import { Injectable } from '@angular/core';

import type { ImageCroppedEvent } from '../models/cropper-events';
import {
  CropperOptionsSchema,
  type CropperOptions,
  type OutputFormat,
} from '../models/cropper-options';
import {
  CropperPositionSchema,
  type CropperPosition,
} from '../models/cropper-position';
import {
  ImageTransformSchema,
  type ImageTransform,
} from '../models/image-transform';
import { mapToNaturalPosition } from './geometry';

export interface CropRequest {
  readonly image: HTMLImageElement;
  readonly cropperPosition: CropperPosition;
  readonly imagePosition: CropperPosition;
  readonly transform: ImageTransform;
  readonly options: CropperOptions;
}

interface OutputDimensions {
  readonly width: number;
  readonly height: number;
}

@Injectable({ providedIn: 'root' })
export class CropEngine {
  private readonly outputUrls = new Set<string>();

  async crop(request: CropRequest): Promise<ImageCroppedEvent> {
    const cropPosition = CropperPositionSchema.safeParse(
      request.cropperPosition,
    );
    const imagePosition = CropperPositionSchema.safeParse(
      request.imagePosition,
    );
    const transform = ImageTransformSchema.safeParse(request.transform);
    const options = CropperOptionsSchema.safeParse(request.options);
    if (
      !cropPosition.success ||
      !imagePosition.success ||
      !transform.success ||
      !options.success
    ) {
      const issues = [
        ...(cropPosition.success ? [] : cropPosition.error.issues),
        ...(imagePosition.success ? [] : imagePosition.error.issues),
        ...(transform.success ? [] : transform.error.issues),
        ...(options.success ? [] : options.error.issues),
      ];
      throw new TypeError(
        `Invalid crop request: ${issues.map((issue) => issue.message).join('; ')}`,
      );
    }

    const transformedImage = drawTransformedImage(
      request.image,
      transform.data,
    );
    const naturalPosition = mapToNaturalPosition(
      cropPosition.data,
      imagePosition.data,
      { width: transformedImage.width, height: transformedImage.height },
    );
    const sourceWidth = naturalPosition.x2 - naturalPosition.x1;
    const sourceHeight = naturalPosition.y2 - naturalPosition.y1;
    if (sourceWidth <= 0 || sourceHeight <= 0) {
      throw new RangeError('The crop selection must overlap the image.');
    }

    const transformedCanvas = drawCrop(
      transformedImage,
      naturalPosition,
      options.data,
    );
    const outputSize = getOutputDimensions(
      transformedCanvas.width,
      transformedCanvas.height,
      options.data,
    );
    const resizedCanvas = resizeCanvas(
      transformedCanvas,
      outputSize,
      options.data,
    );
    const outputCanvas = options.data.roundCropper
      ? applyRoundMask(resizedCanvas, options.data)
      : resizedCanvas;
    const blob = await encodeCanvas(
      outputCanvas,
      options.data.format,
      options.data.imageQuality / 100,
    );

    if (options.data.output === 'base64') {
      return {
        base64: await blobToDataUrl(blob),
        width: outputCanvas.width,
        height: outputCanvas.height,
        cropperPosition: cropPosition.data,
        imagePosition: imagePosition.data,
      };
    }

    const objectUrl = URL.createObjectURL(blob);
    this.outputUrls.add(objectUrl);
    return {
      blob,
      objectUrl,
      width: outputCanvas.width,
      height: outputCanvas.height,
      cropperPosition: cropPosition.data,
      imagePosition: imagePosition.data,
    };
  }

  /** Releases a Blob-mode result URL when the consumer no longer needs it. */
  release(result: ImageCroppedEvent): void {
    if (!result.objectUrl || !this.outputUrls.delete(result.objectUrl)) return;
    URL.revokeObjectURL(result.objectUrl);
  }

  /** Releases any output URLs still owned by this engine instance. */
  destroy(): void {
    for (const url of this.outputUrls) URL.revokeObjectURL(url);
    this.outputUrls.clear();
  }
}

function drawTransformedImage(
  image: HTMLImageElement,
  transform: ImageTransform,
): HTMLCanvasElement {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const scale = transform.scale ?? 1;
  const radians = ((transform.rotate ?? 0) * Math.PI) / 180;
  const rotatedWidth = Math.ceil(
    Math.abs(width * scale * Math.cos(radians)) +
      Math.abs(height * scale * Math.sin(radians)),
  );
  const rotatedHeight = Math.ceil(
    Math.abs(width * scale * Math.sin(radians)) +
      Math.abs(height * scale * Math.cos(radians)),
  );
  const canvas = createCanvas(rotatedWidth, rotatedHeight);
  const context = getContext(canvas);
  // Translation is already reflected in the displayed image bounds used to map
  // the crop selection; applying it here would shift the crop a second time.
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(radians);
  context.scale(
    scale * (transform.flipH ? -1 : 1),
    scale * (transform.flipV ? -1 : 1),
  );
  context.drawImage(image, -width / 2, -height / 2);
  return canvas;
}

function drawCrop(
  image: HTMLCanvasElement,
  position: CropperPosition,
  options: CropperOptions,
): HTMLCanvasElement {
  const width = position.x2 - position.x1;
  const height = position.y2 - position.y1;
  const canvas = createCanvas(width, height);
  const context = getContext(canvas);
  if (shouldFillBackground(options)) {
    context.fillStyle = options.backgroundColor ?? '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(
    image,
    position.x1,
    position.y1,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas;
}

function getOutputDimensions(
  width: number,
  height: number,
  options: CropperOptions,
): OutputDimensions {
  const hasWidth = options.resizeToWidth > 0;
  const hasHeight = options.resizeToHeight > 0;
  if (!hasWidth && !hasHeight) return { width, height };

  const widthScale = hasWidth
    ? options.resizeToWidth / width
    : Number.POSITIVE_INFINITY;
  const heightScale = hasHeight
    ? options.resizeToHeight / height
    : Number.POSITIVE_INFINITY;
  let scale = Math.min(widthScale, heightScale);
  if (hasWidth && hasHeight) {
    return { width: options.resizeToWidth, height: options.resizeToHeight };
  }
  if (options.onlyScaleDown) scale = Math.min(1, scale);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function resizeCanvas(
  source: HTMLCanvasElement,
  size: OutputDimensions,
  options: CropperOptions,
): HTMLCanvasElement {
  if (source.width === size.width && source.height === size.height)
    return source;
  const canvas = createCanvas(size.width, size.height);
  const context = getContext(canvas);
  if (shouldFillBackground(options)) {
    context.fillStyle = options.backgroundColor ?? '#ffffff';
    context.fillRect(0, 0, size.width, size.height);
  }
  const fitScale = Math.min(
    size.width / source.width,
    size.height / source.height,
  );
  const scale = options.onlyScaleDown ? Math.min(1, fitScale) : fitScale;
  const width = source.width * scale;
  const height = source.height * scale;
  context.drawImage(
    source,
    (size.width - width) / 2,
    (size.height - height) / 2,
    width,
    height,
  );
  return canvas;
}

function shouldFillBackground(options: CropperOptions): boolean {
  return (
    options.backgroundColor !== undefined ||
    options.format === 'jpeg' ||
    options.format === 'bmp'
  );
}

/** Applies a final ellipse mask so resizing and output format conversion retain the shape. */
function applyRoundMask(
  source: HTMLCanvasElement,
  options: CropperOptions,
): HTMLCanvasElement {
  const canvas = createCanvas(source.width, source.height);
  const context = getContext(canvas);

  // Formats without alpha need an opaque fill. An explicit background color is
  // also honored for alpha-capable formats, leaving that color in the corners.
  if (shouldFillBackground(options)) {
    context.fillStyle = options.backgroundColor ?? '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  context.beginPath();
  context.ellipse(
    canvas.width / 2,
    canvas.height / 2,
    canvas.width / 2,
    canvas.height / 2,
    0,
    0,
    Math.PI * 2,
  );
  context.clip();
  context.drawImage(source, 0, 0);
  return canvas;
}

function formatToMimeType(format: OutputFormat): string {
  switch (format) {
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'bmp':
      return 'image/bmp';
    case 'ico':
      return 'image/x-icon';
    case 'png':
      return 'image/png';
  }
}

async function encodeCanvas(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  quality: number,
): Promise<Blob> {
  if (format === 'bmp') return encodeBmp(canvas);
  if (format === 'ico') return encodeIco(canvas);
  const type = formatToMimeType(format);
  const blob = await canvasToBlob(canvas, type, quality);
  if (blob.type !== type) {
    throw new Error(`This browser does not support ${format} image export.`);
  }
  return blob;
}

function encodeBmp(canvas: HTMLCanvasElement): Blob {
  const { width, height } = canvas;
  const pixels = getContext(canvas).getImageData(0, 0, width, height).data;
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelBytes = rowSize * height;
  const output = new ArrayBuffer(54 + pixelBytes);
  const view = new DataView(output);
  view.setUint8(0, 0x42);
  view.setUint8(1, 0x4d);
  view.setUint32(2, output.byteLength, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelBytes, true);

  for (let y = 0; y < height; y += 1) {
    const sourceRow = (height - 1 - y) * width * 4;
    const destinationRow = 54 + y * rowSize;
    for (let x = 0; x < width; x += 1) {
      const sourceIndex = sourceRow + x * 4;
      const destinationIndex = destinationRow + x * 3;
      view.setUint8(destinationIndex, pixels[sourceIndex + 2] ?? 0);
      view.setUint8(destinationIndex + 1, pixels[sourceIndex + 1] ?? 0);
      view.setUint8(destinationIndex + 2, pixels[sourceIndex] ?? 0);
    }
  }
  return new Blob([output], { type: 'image/bmp' });
}

async function encodeIco(canvas: HTMLCanvasElement): Promise<Blob> {
  const scale = Math.min(1, 256 / Math.max(canvas.width, canvas.height));
  let iconCanvas = canvas;
  if (scale < 1) {
    iconCanvas = createCanvas(
      Math.max(1, Math.round(canvas.width * scale)),
      Math.max(1, Math.round(canvas.height * scale)),
    );
    getContext(iconCanvas).drawImage(
      canvas,
      0,
      0,
      iconCanvas.width,
      iconCanvas.height,
    );
  }
  const png = await canvasToBlob(iconCanvas, 'image/png', 1);
  const directory = new ArrayBuffer(22);
  const view = new DataView(directory);
  view.setUint16(2, 1, true);
  view.setUint16(4, 1, true);
  view.setUint8(6, iconCanvas.width >= 256 ? 0 : iconCanvas.width);
  view.setUint8(7, iconCanvas.height >= 256 ? 0 : iconCanvas.height);
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, png.size, true);
  view.setUint32(18, 22, true);
  return new Blob([directory, png], { type: 'image/x-icon' });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener(
      'load',
      () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else
          reject(
            new Error('The browser could not encode the image as Base64.'),
          );
      },
      { once: true },
    );
    reader.addEventListener(
      'error',
      () => reject(reader.error ?? new Error('Image encoding failed.')),
      {
        once: true,
      },
    );
    reader.readAsDataURL(blob);
  });
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}

function getContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context)
    throw new Error('The browser could not create a 2D canvas context.');
  return context;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`The browser could not encode ${type}.`));
      },
      type,
      quality,
    );
  });
}
