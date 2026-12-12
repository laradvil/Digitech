import type { CropperOptions } from '../models/cropper-options';
import type {
  CropperPosition,
  Dimensions,
  ResizeDirection,
} from '../models/cropper-position';

export interface ResizeConstraints {
  readonly aspectRatio: number;
  readonly maintainAspectRatio: boolean;
  readonly minWidth?: number;
  readonly minHeight?: number;
  readonly maxWidth?: number;
  readonly maxHeight?: number;
  readonly staticSize?: boolean;
}

/** Places the largest centered crop that fits the display image and options. */
export function createInitialCropperPosition(
  displaySize: Dimensions,
  naturalSize: Dimensions,
  options: Pick<
    CropperOptions,
    | 'aspectRatio'
    | 'maintainAspectRatio'
    | 'cropperStaticWidth'
    | 'cropperStaticHeight'
    | 'cropperMaxWidth'
    | 'cropperMaxHeight'
  >,
): CropperPosition {
  const scale = Math.min(
    displaySize.width / naturalSize.width,
    displaySize.height / naturalSize.height,
  );
  const maxWidth =
    options.cropperMaxWidth > 0
      ? Math.min(displaySize.width, options.cropperMaxWidth * scale)
      : displaySize.width;
  const maxHeight =
    options.cropperMaxHeight > 0
      ? Math.min(displaySize.height, options.cropperMaxHeight * scale)
      : displaySize.height;
  let width: number;
  let height: number;

  if (options.cropperStaticWidth > 0 && options.cropperStaticHeight > 0) {
    const staticScale = Math.min(
      scale,
      displaySize.width / options.cropperStaticWidth,
      displaySize.height / options.cropperStaticHeight,
    );
    width = options.cropperStaticWidth * staticScale;
    height = options.cropperStaticHeight * staticScale;
  } else if (options.maintainAspectRatio) {
    width = Math.min(maxWidth, maxHeight * options.aspectRatio);
    height = width / options.aspectRatio;
  } else {
    width = maxWidth;
    height = maxHeight;
  }

  width = Math.min(width, displaySize.width);
  height = Math.min(height, displaySize.height);
  const left = (displaySize.width - width) / 2;
  const top = (displaySize.height - height) / 2;
  return { x1: left, y1: top, x2: left + width, y2: top + height };
}

/** Applies pointer deltas, aspect/dimension constraints, and image bounds. */
export function resizeCropperPosition(
  current: CropperPosition,
  deltaX: number,
  deltaY: number,
  direction: ResizeDirection,
  bounds: Dimensions,
  constraints: ResizeConstraints,
): CropperPosition {
  const currentWidth = Math.max(0, current.x2 - current.x1);
  const currentHeight = Math.max(0, current.y2 - current.y1);
  if (direction === 'move' || direction === 'move-image') {
    const x1 = clamp(
      current.x1 + deltaX,
      0,
      Math.max(0, bounds.width - currentWidth),
    );
    const y1 = clamp(
      current.y1 + deltaY,
      0,
      Math.max(0, bounds.height - currentHeight),
    );
    return { x1, y1, x2: x1 + currentWidth, y2: y1 + currentHeight };
  }
  if (constraints.staticSize) return current;

  const fromLeft = direction.includes('left');
  const fromRight = direction.includes('right');
  const fromTop = direction.includes('top');
  const fromBottom = direction.includes('bottom');
  let width = currentWidth;
  let height = currentHeight;

  if (fromLeft || fromRight) {
    width = currentWidth + (fromLeft ? -deltaX : deltaX);
    if (constraints.maintainAspectRatio)
      height = width / constraints.aspectRatio;
  }
  if (fromTop || fromBottom) {
    height = currentHeight + (fromTop ? -deltaY : deltaY);
    if (constraints.maintainAspectRatio)
      width = height * constraints.aspectRatio;
  }
  if (
    constraints.maintainAspectRatio &&
    (fromLeft || fromRight) &&
    (fromTop || fromBottom)
  ) {
    const widthChange =
      Math.abs(width - currentWidth) / Math.max(currentWidth, 1);
    const heightChange =
      Math.abs(height - currentHeight) / Math.max(currentHeight, 1);
    if (widthChange >= heightChange) height = width / constraints.aspectRatio;
    else width = height * constraints.aspectRatio;
  }

  const minWidth = Math.max(1, constraints.minWidth ?? 0);
  const minHeight = Math.max(1, constraints.minHeight ?? 0);
  const maxWidth = Math.min(bounds.width, constraints.maxWidth ?? bounds.width);
  const maxHeight = Math.min(
    bounds.height,
    constraints.maxHeight ?? bounds.height,
  );

  if (constraints.maintainAspectRatio) {
    const ratio = constraints.aspectRatio;
    const minimum = Math.max(minWidth, minHeight * ratio);
    const maximum = Math.min(maxWidth, maxHeight * ratio);
    width = clamp(
      width,
      Math.min(minimum, maximum),
      Math.max(minimum, maximum),
    );
    height = width / ratio;
  } else {
    width = clamp(width, Math.min(minWidth, maxWidth), maxWidth);
    height = clamp(height, Math.min(minHeight, maxHeight), maxHeight);
  }

  let x1 = fromLeft
    ? current.x2 - width
    : fromRight
      ? current.x1
      : current.x1 + (currentWidth - width) / 2;
  let y1 = fromTop
    ? current.y2 - height
    : fromBottom
      ? current.y1
      : current.y1 + (currentHeight - height) / 2;
  x1 = clamp(x1, 0, Math.max(0, bounds.width - width));
  y1 = clamp(y1, 0, Math.max(0, bounds.height - height));
  return { x1, y1, x2: x1 + width, y2: y1 + height };
}

/** Maps display-space crop coordinates into the displayed image's natural pixels. */
export function mapToNaturalPosition(
  crop: CropperPosition,
  displayedImage: CropperPosition,
  naturalSize: Dimensions,
): CropperPosition {
  const displayWidth = displayedImage.x2 - displayedImage.x1;
  const displayHeight = displayedImage.y2 - displayedImage.y1;
  if (displayWidth <= 0 || displayHeight <= 0) {
    throw new RangeError(
      'Displayed image bounds must have positive dimensions.',
    );
  }

  const scaleX = naturalSize.width / displayWidth;
  const scaleY = naturalSize.height / displayHeight;
  return {
    x1: clamp((crop.x1 - displayedImage.x1) * scaleX, 0, naturalSize.width),
    y1: clamp((crop.y1 - displayedImage.y1) * scaleY, 0, naturalSize.height),
    x2: clamp((crop.x2 - displayedImage.x1) * scaleX, 0, naturalSize.width),
    y2: clamp((crop.y2 - displayedImage.y1) * scaleY, 0, naturalSize.height),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
