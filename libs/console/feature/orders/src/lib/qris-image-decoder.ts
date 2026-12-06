import jsQR from 'jsqr';

const MAX_QRIS_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_QRIS_IMAGE_PIXELS = 40_000_000;
const MAX_DECODE_DIMENSION = 2048;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const DEFAULT_ERROR_MESSAGES = {
  qrisWrongType: 'Choose a JPG, PNG, or WebP QR image.',
  qrisFileTooLarge: 'The QR image must be smaller than 10 MB.',
  qrisDimensionsUnsupported: 'The QR image dimensions are not supported.',
  qrisDecodeUnavailable: 'Image decoding is unavailable in this browser.',
  qrisNotFound: 'No readable QR code was found in this image.',
} as const;

export async function decodeQrisImage(
  file: File,
  translate: (key: keyof typeof DEFAULT_ERROR_MESSAGES) => string = (key) =>
    DEFAULT_ERROR_MESSAGES[key],
): Promise<string> {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    throw new Error(translate('qrisWrongType'));
  }
  if (file.size === 0 || file.size > MAX_QRIS_IMAGE_BYTES) {
    throw new Error(translate('qrisFileTooLarge'));
  }

  const bitmap = await createImageBitmap(file);
  try {
    if (
      bitmap.width === 0 ||
      bitmap.height === 0 ||
      bitmap.width * bitmap.height > MAX_QRIS_IMAGE_PIXELS
    ) {
      throw new Error(translate('qrisDimensionsUnsupported'));
    }

    const scale = Math.min(
      1,
      MAX_DECODE_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new Error(translate('qrisDecodeUnavailable'));
    }

    context.drawImage(bitmap, 0, 0, width, height);
    const imageData = context.getImageData(0, 0, width, height);
    const decoded = jsQR(imageData.data, width, height, {
      inversionAttempts: 'attemptBoth',
    });
    if (!decoded) {
      throw new Error(translate('qrisNotFound'));
    }

    return decoded.data;
  } finally {
    bitmap.close();
  }
}
