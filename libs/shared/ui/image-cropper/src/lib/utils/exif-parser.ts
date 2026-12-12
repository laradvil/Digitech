export interface ExifTransform {
  readonly rotate: 0 | 90 | 180 | 270;
  readonly flip: boolean;
}

const JPEG_START = 0xffd8;
const APP1_MARKER = 0xffe1;
const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0, 0] as const;
const ORIENTATION_TAG = 0x0112;

/** Returns EXIF orientation 1–8, or 1 when the buffer has no valid EXIF tag. */
export function parseExifOrientation(buffer: ArrayBuffer): number {
  const bytes = new DataView(buffer);
  if (bytes.byteLength < 4 || bytes.getUint16(0, false) !== JPEG_START) {
    return 1;
  }

  let offset = 2;
  while (offset + 4 <= bytes.byteLength) {
    if (bytes.getUint8(offset) !== 0xff) {
      offset += 1;
      continue;
    }

    while (offset < bytes.byteLength && bytes.getUint8(offset) === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.byteLength) return 1;

    const marker = 0xff00 | bytes.getUint8(offset);
    offset += 1;
    if (marker === 0xffd9 || marker === 0xffda) return 1;
    if (marker === 0xff01 || (marker >= 0xffd0 && marker <= 0xffd7)) continue;
    if (offset + 2 > bytes.byteLength) return 1;

    const segmentLength = bytes.getUint16(offset, false);
    const segmentStart = offset + 2;
    const segmentEnd = offset + segmentLength;
    if (segmentLength < 2 || segmentEnd > bytes.byteLength) return 1;

    if (marker === APP1_MARKER) {
      const orientation = readExifOrientation(bytes, segmentStart, segmentEnd);
      if (orientation !== null) return orientation;
    }
    offset = segmentEnd;
  }
  return 1;
}

function readExifOrientation(
  bytes: DataView,
  start: number,
  end: number,
): number | null {
  if (start + EXIF_HEADER.length + 8 > end) return null;
  for (let index = 0; index < EXIF_HEADER.length; index += 1) {
    if (bytes.getUint8(start + index) !== EXIF_HEADER[index]) return null;
  }

  const tiffStart = start + EXIF_HEADER.length;
  const byteOrder = bytes.getUint16(tiffStart, false);
  const littleEndian = byteOrder === 0x4949;
  if (!littleEndian && byteOrder !== 0x4d4d) return null;
  if (bytes.getUint16(tiffStart + 2, littleEndian) !== 42) return null;

  const directoryOffset = bytes.getUint32(tiffStart + 4, littleEndian);
  const directory = tiffStart + directoryOffset;
  if (directory + 2 > end) return null;

  const entryCount = bytes.getUint16(directory, littleEndian);
  const entriesStart = directory + 2;
  for (let index = 0; index < entryCount; index += 1) {
    const entry = entriesStart + index * 12;
    if (entry + 12 > end) return null;
    if (bytes.getUint16(entry, littleEndian) !== ORIENTATION_TAG) continue;

    const fieldType = bytes.getUint16(entry + 2, littleEndian);
    const valueCount = bytes.getUint32(entry + 4, littleEndian);
    if (fieldType !== 3 || valueCount < 1) return null;

    const valueOffset =
      valueCount === 1
        ? entry + 8
        : tiffStart + bytes.getUint32(entry + 8, littleEndian);
    if (valueOffset + 2 > end) return null;
    const orientation = bytes.getUint16(valueOffset, littleEndian);
    return orientation >= 1 && orientation <= 8 ? orientation : null;
  }
  return null;
}

export function exifOrientationToTransform(orientation: number): ExifTransform {
  switch (orientation) {
    case 2:
      return { rotate: 0, flip: true };
    case 3:
      return { rotate: 180, flip: false };
    case 4:
      return { rotate: 180, flip: true };
    case 5:
      return { rotate: 90, flip: true };
    case 6:
      return { rotate: 90, flip: false };
    case 7:
      return { rotate: 270, flip: true };
    case 8:
      return { rotate: 270, flip: false };
    default:
      return { rotate: 0, flip: false };
  }
}
