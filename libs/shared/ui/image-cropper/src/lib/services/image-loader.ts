import { Injectable } from '@angular/core';

import type { LoadedImage } from '../models/cropper-events';
import {
  ImageNormalizationOptionsSchema,
  type ImageNormalizationOptions,
} from '../models/cropper-options';
import { ImageSourceSchema, type ImageSource } from '../models/image-source';
import {
  exifOrientationToTransform,
  parseExifOrientation,
} from '../utils/exif-parser';

interface OrientationMatrix {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
  readonly width: number;
  readonly height: number;
}

@Injectable({ providedIn: 'root' })
export class ImageLoader {
  private readonly objectUrls = new Set<string>();

  async load(
    source: ImageSource,
    options: ImageNormalizationOptions,
    signal?: AbortSignal,
  ): Promise<LoadedImage> {
    const parsedSource = ImageSourceSchema.safeParse(source);
    if (!parsedSource.success) {
      throw new TypeError(
        formatValidationError(
          'Invalid image source',
          parsedSource.error.issues,
        ),
      );
    }
    const parsedOptions = ImageNormalizationOptionsSchema.safeParse(options);
    if (!parsedOptions.success) {
      throw new TypeError(
        formatValidationError(
          'Invalid cropper options',
          parsedOptions.error.issues,
        ),
      );
    }

    const createdUrls: string[] = [];
    try {
      throwIfAborted(signal);
      const file = await resolveImageBlob(
        parsedSource.data,
        signal,
        parsedOptions.data.maxSourceBytes,
      );
      throwIfAborted(signal);
      const orientation = parseExifOrientation(await file.arrayBuffer());
      const exifTransform = exifOrientationToTransform(orientation);
      const originalUrl = this.createObjectUrl(file, createdUrls);
      const originalImage = await decodeImage(originalUrl, signal);

      const normalizedCanvas = normalizeImage(
        originalImage,
        orientation,
        parsedOptions.data,
      );
      const normalizedBlob = await canvasToBlob(normalizedCanvas, 'image/png');
      throwIfAborted(signal);
      const transformedUrl = this.createObjectUrl(normalizedBlob, createdUrls);
      const transformedImage = await decodeImage(transformedUrl, signal);

      return {
        original: {
          objectUrl: originalUrl,
          image: originalImage,
          size: {
            width: originalImage.naturalWidth,
            height: originalImage.naturalHeight,
          },
        },
        transformed: {
          objectUrl: transformedUrl,
          image: transformedImage,
          size: {
            width: normalizedCanvas.width,
            height: normalizedCanvas.height,
          },
        },
        exifTransform,
      };
    } catch (error) {
      this.revokeUrls(createdUrls);
      throw error;
    }
  }

  /** Releases the object URLs owned by one loaded image result. */
  release(image: LoadedImage): void {
    this.revokeUrls([image.original.objectUrl, image.transformed.objectUrl]);
  }

  /** Releases every URL still owned by this loader instance. */
  destroy(): void {
    this.revokeUrls([...this.objectUrls]);
  }

  private createObjectUrl(blob: Blob, createdUrls: string[]): string {
    const url = URL.createObjectURL(blob);
    this.objectUrls.add(url);
    createdUrls.push(url);
    return url;
  }

  private revokeUrls(urls: readonly string[]): void {
    for (const url of urls) {
      if (!this.objectUrls.delete(url)) continue;
      URL.revokeObjectURL(url);
    }
  }
}

async function resolveImageBlob(
  source: ImageSource,
  signal?: AbortSignal,
  maxSourceBytes = 3 * 1024 * 1024,
): Promise<Blob> {
  switch (source.kind) {
    case 'file':
      assertWithinSize(source.file.size, maxSourceBytes);
      return source.file;
    case 'base64': {
      const response = await fetch(source.data, { signal: signal ?? null });
      if (!response.ok)
        throw new Error('Could not decode the supplied image data.');
      return readLimitedResponse(response, maxSourceBytes);
    }
    case 'url': {
      const response = await fetch(source.url, {
        mode: 'cors',
        credentials: 'omit',
        signal: signal ?? null,
      });
      if (!response.ok) {
        throw new Error(`Could not load image (${response.status}).`);
      }
      return readLimitedResponse(response, maxSourceBytes);
    }
    case 'event': {
      const eventTarget = source.event.target;
      const eventCurrentTarget = source.event.currentTarget;
      const input = isFileInput(eventTarget)
        ? eventTarget
        : isFileInput(eventCurrentTarget)
          ? eventCurrentTarget
          : null;
      const file = input?.files?.item(0);
      if (!file)
        throw new TypeError('The image input event has no selected file.');
      assertWithinSize(file.size, maxSourceBytes);
      return file;
    }
  }
}

async function readLimitedResponse(
  response: Response,
  limit: number,
): Promise<Blob> {
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > limit) {
    throw new RangeError(
      `Image exceeds the ${formatBytes(limit)} source size limit.`,
    );
  }
  if (!response.body) {
    const blob = await response.blob();
    assertWithinSize(blob.size, limit);
    return blob;
  }
  const reader = response.body.getReader();
  const chunks: ArrayBuffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new RangeError(
          `Image exceeds the ${formatBytes(limit)} source size limit.`,
        );
      }
      const ownedChunk = new Uint8Array(value.byteLength);
      ownedChunk.set(value);
      chunks.push(ownedChunk.buffer);
    }
  } finally {
    reader.releaseLock();
  }
  return new Blob(chunks, { type: response.headers.get('content-type') ?? '' });
}

function assertWithinSize(size: number, limit: number): void {
  if (size > limit)
    throw new RangeError(
      `Image exceeds the ${formatBytes(limit)} source size limit.`,
    );
}

function formatBytes(value: number): string {
  return value % (1024 * 1024) === 0
    ? `${value / (1024 * 1024)} MB`
    : `${Math.round(value / 1024)} KB`;
}

function isFileInput(value: EventTarget | null): value is HTMLInputElement {
  return (
    typeof HTMLInputElement !== 'undefined' &&
    value instanceof HTMLInputElement &&
    value.type === 'file'
  );
}

async function decodeImage(
  url: string,
  signal?: AbortSignal,
): Promise<HTMLImageElement> {
  throwIfAborted(signal);
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  await image.decode();
  throwIfAborted(signal);
  return image;
}

function normalizeImage(
  image: HTMLImageElement,
  orientation: number,
  options: ImageNormalizationOptions,
): HTMLCanvasElement {
  const oriented = orientImage(image, orientation);
  const rotation = normalizeCanvasRotation(options.canvasRotation);
  const rotated = rotateCanvas(oriented, rotation);
  if (!options.containWithinAspectRatio) {
    if (options.backgroundColor) {
      const canvas = createCanvas(rotated.width, rotated.height);
      const context = getContext(canvas);
      context.fillStyle = options.backgroundColor;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(rotated, 0, 0);
      return canvas;
    }
    return rotated;
  }

  const aspectRatio = options.aspectRatio;
  const ratio = rotated.width / rotated.height;
  const width =
    ratio > aspectRatio
      ? rotated.width
      : Math.ceil(rotated.height * aspectRatio);
  const height =
    ratio > aspectRatio
      ? Math.ceil(rotated.width / aspectRatio)
      : rotated.height;
  const canvas = createCanvas(width, height);
  const context = getContext(canvas);
  if (options.backgroundColor) {
    context.fillStyle = options.backgroundColor;
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(
    rotated,
    (width - rotated.width) / 2,
    (height - rotated.height) / 2,
  );
  return canvas;
}

function orientImage(
  image: HTMLImageElement,
  orientation: number,
): HTMLCanvasElement {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const matrix = getOrientationMatrix(orientation, width, height);
  const canvas = createCanvas(matrix.width, matrix.height);
  const context = getContext(canvas);
  context.setTransform(
    matrix.a,
    matrix.b,
    matrix.c,
    matrix.d,
    matrix.e,
    matrix.f,
  );
  context.drawImage(image, 0, 0);
  return canvas;
}

function getOrientationMatrix(
  orientation: number,
  width: number,
  height: number,
): OrientationMatrix {
  switch (orientation) {
    case 2:
      return { a: -1, b: 0, c: 0, d: 1, e: width, f: 0, width, height };
    case 3:
      return { a: -1, b: 0, c: 0, d: -1, e: width, f: height, width, height };
    case 4:
      return { a: 1, b: 0, c: 0, d: -1, e: 0, f: height, width, height };
    case 5:
      return {
        a: 0,
        b: 1,
        c: 1,
        d: 0,
        e: 0,
        f: 0,
        width: height,
        height: width,
      };
    case 6:
      return {
        a: 0,
        b: 1,
        c: -1,
        d: 0,
        e: height,
        f: 0,
        width: height,
        height: width,
      };
    case 7:
      return {
        a: 0,
        b: -1,
        c: -1,
        d: 0,
        e: height,
        f: width,
        width: height,
        height: width,
      };
    case 8:
      return {
        a: 0,
        b: -1,
        c: 1,
        d: 0,
        e: 0,
        f: width,
        width: height,
        height: width,
      };
    default:
      return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, width, height };
  }
}

function rotateCanvas(
  source: HTMLCanvasElement,
  rotation: number,
): HTMLCanvasElement {
  const swapsDimensions = rotation === 90 || rotation === 270;
  const width = swapsDimensions ? source.height : source.width;
  const height = swapsDimensions ? source.width : source.height;
  const canvas = createCanvas(width, height);
  const context = getContext(canvas);
  context.translate(width / 2, height / 2);
  context.rotate((rotation * Math.PI) / 180);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

function normalizeCanvasRotation(rotation: number): 0 | 90 | 180 | 270 {
  if (!Number.isInteger(rotation) || rotation % 90 !== 0) {
    throw new RangeError('Canvas rotation must be a multiple of 90 degrees.');
  }
  return (((rotation % 360) + 360) % 360) as 0 | 90 | 180 | 270;
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}

function getContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context)
    throw new Error('The browser could not create a 2D canvas context.');
  return context;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else
        reject(new Error('The browser could not encode the normalized image.'));
    }, type);
  });
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw (
      signal.reason ??
      new DOMException('The image load was canceled.', 'AbortError')
    );
  }
}

function formatValidationError(
  label: string,
  issues: readonly { readonly path: PropertyKey[]; readonly message: string }[],
): string {
  const details = issues
    .map(
      (issue) =>
        `${issue.path.map(String).join('.') || 'value'}: ${issue.message}`,
    )
    .join('; ');
  return `${label}: ${details}`;
}
