import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  CropperOptionsSchema,
  DEFAULT_CROPPER_OPTIONS,
  type CropperOptions,
  type CropperOptionsPatch,
  type OutputFormat,
  type OutputType,
} from '../models/cropper-options';
import type {
  CropperPosition,
  Dimensions,
  ResizeDirection,
} from '../models/cropper-position';
import type { ImageCroppedEvent, LoadedImage } from '../models/cropper-events';
import type { ImageSource } from '../models/image-source';
import type { CropperTheme } from '../models/cropper-theme';
import {
  ImageTransformSchema,
  type ImageTransform,
} from '../models/image-transform';
import { CropEngine } from '../services/crop-engine';
import {
  createInitialCropperPosition,
  resizeCropperPosition,
} from '../services/geometry';
import { ImageLoader } from '../services/image-loader';

type SourceSelection =
  | { readonly kind: 'none' }
  | { readonly kind: 'source'; readonly source: ImageSource }
  | { readonly kind: 'conflict'; readonly count: number };

type LoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

type ActivePointer = {
  readonly x: number;
  readonly y: number;
};

type PointerGesture =
  | {
      readonly kind: 'single';
      readonly pointerId: number;
      readonly direction: ResizeDirection;
      readonly startX: number;
      readonly startY: number;
      readonly cropper: CropperPosition;
      readonly transform: ImageTransform;
    }
  | {
      readonly kind: 'pinch';
      readonly startDistance: number;
      readonly startScale: number;
      readonly transform: ImageTransform;
    };

interface ResizeHandle {
  readonly direction: ResizeDirection;
  readonly className: string;
  readonly label: string;
}

@Component({
  selector: 'ngx-image-cropper',
  templateUrl: './image-cropper.html',
  styleUrl: './image-cropper.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ImageLoader, CropEngine],
  host: {
    '[attr.data-theme]': 'theme()',
  },
})
export class ImageCropper {
  readonly imageChangedEvent = input<Event | null>(null);
  readonly imageFile = input<Blob | File | null>(null);
  readonly imageBase64 = input<string | null>(null);
  readonly imageURL = input<string | null>(null);

  readonly format = input<OutputFormat>('png');
  readonly output = input<OutputType>('blob');
  readonly aspectRatio = input(1, { transform: numberAttribute });
  readonly maintainAspectRatio = input(true, { transform: booleanAttribute });
  readonly containWithinAspectRatio = input(false, { transform: booleanAttribute });
  readonly resizeToWidth = input(0, { transform: numberAttribute });
  readonly resizeToHeight = input(0, { transform: numberAttribute });
  readonly cropperStaticWidth = input(0, { transform: numberAttribute });
  readonly cropperStaticHeight = input(0, { transform: numberAttribute });
  readonly cropperMinWidth = input(0, { transform: numberAttribute });
  readonly cropperMinHeight = input(0, { transform: numberAttribute });
  readonly cropperMaxWidth = input(0, { transform: numberAttribute });
  readonly cropperMaxHeight = input(0, { transform: numberAttribute });
  readonly initialStepSize = input(3, { transform: numberAttribute });
  readonly onlyScaleDown = input(false, { transform: booleanAttribute });
  readonly roundCropper = input(false, { transform: booleanAttribute });
  readonly imageQuality = input(92, { transform: numberAttribute });
  readonly autoCrop = input(true, { transform: booleanAttribute });
  readonly alignImage = input<'left' | 'center'>('center');
  readonly backgroundColor = input<string | undefined>(undefined);
  readonly hideResizeSquares = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly canvasRotation = input(0, { transform: numberAttribute });
  readonly allowMoveImage = input(false, { transform: booleanAttribute });
  readonly imageAltText = input('');
  readonly cropperFrameAriaLabel = input('Crop photo');
  readonly options = input<CropperOptionsPatch | undefined>(undefined);
  readonly theme = input<CropperTheme>('system');
  readonly accentColor = input<string | undefined>(undefined);

  readonly cropper = model<CropperPosition>({
    x1: -100,
    y1: -100,
    x2: 10000,
    y2: 10000,
  });
  readonly transform = model<ImageTransform>({});

  readonly imageCropped = output<ImageCroppedEvent>();
  readonly imageLoaded = output<LoadedImage>();
  readonly cropperReady = output<Dimensions>();
  readonly startCropImage = output<void>();
  readonly loadImageFailed = output<void>();

  readonly loadedImage = signal<LoadedImage | null>(null);
  readonly loadStatus = signal<LoadStatus>('idle');
  readonly error = signal<Error | null>(null);
  readonly isLoading = computed(() => this.loadStatus() === 'loading');
  readonly hasValue = computed(() => this.loadedImage() !== null);
  readonly errorMessage = computed(
    () => this.error()?.message ?? this.transformErrorMessage(),
  );
  private readonly transformResult = computed(() =>
    ImageTransformSchema.safeParse(this.transform()),
  );
  private readonly resolvedTransform = computed<ImageTransform>(() => {
    const result = this.transformResult();
    return result.success ? result.data : {};
  });
  readonly transformErrorMessage = computed(() => {
    const result = this.transformResult();
    return result.success ? null : formatIssues(result.error.issues);
  });
  readonly cropperWidth = computed(() => Math.max(0, this.cropper().x2 - this.cropper().x1));
  readonly cropperHeight = computed(() => Math.max(0, this.cropper().y2 - this.cropper().y1));
  readonly effectiveStepSize = computed(
    () => this.stepSizeOverride() ?? this.resolvedConfig().initialStepSize,
  );
  readonly imageTransformStyle = computed(() => {
    const transform = this.resolvedTransform();
    const size = this.loadedImage()?.transformed.size;
    const displaySize = this.baseDisplaySize();
    const translateH = size && displaySize && size.width > 0
      ? ((transform.translateH ?? 0) * displaySize.width) / size.width
      : transform.translateH ?? 0;
    const translateV = size && displaySize && size.height > 0
      ? ((transform.translateV ?? 0) * displaySize.height) / size.height
      : transform.translateV ?? 0;
    return [
      `translate(${translateH}px, ${translateV}px)`,
      `rotate(${transform.rotate ?? 0}deg)`,
      `scale(${transform.scale ?? 1})`,
      `scaleX(${transform.flipH ? -1 : 1})`,
      `scaleY(${transform.flipV ? -1 : 1})`,
    ].join(' ');
  });

  readonly resizeHandles: readonly ResizeHandle[] = [
    { direction: 'topleft', className: 'ngx-ic-handle ngx-ic-handle--top-left', label: 'Resize from top left' },
    { direction: 'top', className: 'ngx-ic-handle ngx-ic-handle--top', label: 'Resize from top' },
    { direction: 'topright', className: 'ngx-ic-handle ngx-ic-handle--top-right', label: 'Resize from top right' },
    { direction: 'right', className: 'ngx-ic-handle ngx-ic-handle--right', label: 'Resize from right' },
    { direction: 'bottomright', className: 'ngx-ic-handle ngx-ic-handle--bottom-right', label: 'Resize from bottom right' },
    { direction: 'bottom', className: 'ngx-ic-handle ngx-ic-handle--bottom', label: 'Resize from bottom' },
    { direction: 'bottomleft', className: 'ngx-ic-handle ngx-ic-handle--bottom-left', label: 'Resize from bottom left' },
    { direction: 'left', className: 'ngx-ic-handle ngx-ic-handle--left', label: 'Resize from left' },
  ];

  private readonly individualOptions = computed<CropperOptions>(() => ({
    format: this.format(),
    output: this.output(),
    aspectRatio: this.aspectRatio(),
    maintainAspectRatio: this.maintainAspectRatio(),
    containWithinAspectRatio: this.containWithinAspectRatio(),
    resizeToWidth: this.resizeToWidth(),
    resizeToHeight: this.resizeToHeight(),
    cropperStaticWidth: this.cropperStaticWidth(),
    cropperStaticHeight: this.cropperStaticHeight(),
    cropperMinWidth: this.cropperMinWidth(),
    cropperMinHeight: this.cropperMinHeight(),
    cropperMaxWidth: this.cropperMaxWidth(),
    cropperMaxHeight: this.cropperMaxHeight(),
    initialStepSize: this.initialStepSize(),
    onlyScaleDown: this.onlyScaleDown(),
    roundCropper: this.roundCropper(),
    imageQuality: this.imageQuality(),
    autoCrop: this.autoCrop(),
    alignImage: this.alignImage(),
    backgroundColor: this.backgroundColor(),
    hideResizeSquares: this.hideResizeSquares(),
    disabled: this.disabled(),
    canvasRotation: this.canvasRotation(),
    allowMoveImage: this.allowMoveImage(),
    imageAltText: this.imageAltText(),
    cropperFrameAriaLabel: this.cropperFrameAriaLabel(),
  }));

  private readonly configResult = computed(() =>
    CropperOptionsSchema.safeParse({
      ...this.individualOptions(),
      ...this.options(),
    }),
  );
  readonly resolvedConfig = computed<CropperOptions>(() => {
    const result = this.configResult();
    return result.success ? result.data : DEFAULT_CROPPER_OPTIONS;
  });

  private readonly sourceSelection = computed<SourceSelection>(() => {
    const activeSources: ImageSource[] = [];
    const event = this.imageChangedEvent();
    const file = this.imageFile();
    const base64 = this.imageBase64();
    const url = this.imageURL();
    if (event) activeSources.push({ kind: 'event', event });
    if (file) activeSources.push({ kind: 'file', file });
    if (base64) activeSources.push({ kind: 'base64', data: base64 });
    if (url) activeSources.push({ kind: 'url', url });

    if (activeSources.length === 0) return { kind: 'none' };
    if (activeSources.length > 1) {
      return { kind: 'conflict', count: activeSources.length };
    }
    const source = activeSources[0];
    return source ? { kind: 'source', source } : { kind: 'none' };
  });

  private readonly normalizationOptions = computed(() => {
    const config = this.resolvedConfig();
    return {
      aspectRatio: config.aspectRatio,
      containWithinAspectRatio: config.containWithinAspectRatio,
      canvasRotation: config.canvasRotation,
      backgroundColor: config.backgroundColor,
    };
  });

  private readonly cropperViewport = viewChild<ElementRef<HTMLDivElement>>('cropperViewport');
  private readonly sourceImage = viewChild<ElementRef<HTMLImageElement>>('sourceImage');
  private readonly imagePosition = signal<CropperPosition | null>(null);
  private readonly baseDisplaySize = signal<Dimensions | null>(null);
  private readonly positionInitialized = signal(false);
  private readonly stepSizeOverride = signal<number | null>(null);
  private readonly activePointers = new Map<number, ActivePointer>();
  private pointerGesture: PointerGesture | null = null;
  private readonly loader = inject(ImageLoader);
  private readonly cropEngine = inject(CropEngine);
  private readonly destroyRef = inject(DestroyRef);
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    effect((onCleanup) => {
      const selection = this.sourceSelection();
      const config = this.configResult();
      this.loadedImage.set(null);
      this.error.set(null);
      this.imagePosition.set(null);
      this.baseDisplaySize.set(null);
      this.positionInitialized.set(false);

      if (selection.kind === 'none') {
        this.loadStatus.set('idle');
        return;
      }
      if (selection.kind === 'conflict') {
        this.failLoad(new Error(`Provide one image source; received ${selection.count}.`));
        return;
      }
      if (!config.success) {
        this.failLoad(new Error(formatIssues(config.error.issues)));
        return;
      }

      const controller = new AbortController();
      let ownedImage: LoadedImage | null = null;
      this.loadStatus.set('loading');
      onCleanup(() => {
        controller.abort();
        if (ownedImage) this.loader.release(ownedImage);
      });

      void this.loader
        .load(selection.source, this.normalizationOptions(), controller.signal)
        .then((loaded) => {
          if (controller.signal.aborted) {
            this.loader.release(loaded);
            return;
          }
          ownedImage = loaded;
          this.loadedImage.set(loaded);
          this.loadStatus.set('loaded');
          this.imageLoaded.emit(loaded);
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) this.failLoad(toError(error));
        });
    });

    afterNextRender(() => {
      const viewport = this.cropperViewport()?.nativeElement;
      if (!viewport || typeof ResizeObserver === 'undefined') return;
      this.resizeObserver = new ResizeObserver(() => this.updateLayout());
      this.resizeObserver.observe(viewport);
      this.updateLayout();
    });
    afterRenderEffect({
      mixedReadWrite: () => {
        this.resolvedTransform();
        untracked(() => this.updateLayout(true));
      },
    });
    this.destroyRef.onDestroy(() => {
      this.resizeObserver?.disconnect();
      this.loader.destroy();
      this.cropEngine.destroy();
    });
  }

  onImageElementLoaded(): void {
    this.updateLayout();
  }

  onPointerDown(event: PointerEvent, direction: ResizeDirection): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.resolvedConfig().disabled || !this.positionInitialized()) return;

    const target = event.target;
    if (target instanceof HTMLElement && typeof target.setPointerCapture === 'function') {
      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic pointer events and detached targets cannot capture pointers.
      }
    }
    this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.activePointers.size === 1) {
      const actualDirection =
        direction === 'move' && this.resolvedConfig().allowMoveImage
          ? 'move-image'
          : direction;
      this.pointerGesture = {
        kind: 'single',
        pointerId: event.pointerId,
        direction: actualDirection,
        startX: event.clientX,
        startY: event.clientY,
        cropper: this.cropper(),
        transform: this.resolvedTransform(),
      };
      return;
    }

    if (this.activePointers.size === 2) {
      const pointers = [...this.activePointers.values()];
      const first = pointers[0];
      const second = pointers[1];
      if (!first || !second) return;
      this.pointerGesture = {
        kind: 'pinch',
        startDistance: Math.max(1, distance(first, second)),
        startScale: this.resolvedTransform().scale ?? 1,
        transform: this.resolvedTransform(),
      };
    }
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.activePointers.has(event.pointerId)) return;
    event.preventDefault();
    this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.activePointers.size === 2 && this.pointerGesture?.kind === 'pinch') {
      const pointers = [...this.activePointers.values()];
      const first = pointers[0];
      const second = pointers[1];
      if (!first || !second) return;
      const scale = clamp(
        this.pointerGesture.startScale *
          (distance(first, second) / this.pointerGesture.startDistance),
        0.1,
        10,
      );
      this.transform.set({ ...this.pointerGesture.transform, scale });
      return;
    }

    const gesture = this.pointerGesture;
    if (this.activePointers.size !== 1 || gesture?.kind !== 'single') return;
    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    if (gesture.direction === 'move-image') {
      if (!this.resolvedConfig().allowMoveImage) return;
      const imagePosition = this.imagePosition();
      const loaded = this.loadedImage();
      if (!imagePosition || !loaded) return;
      const displayWidth = imagePosition.x2 - imagePosition.x1;
      const displayHeight = imagePosition.y2 - imagePosition.y1;
      this.transform.set({
        ...gesture.transform,
        translateH:
          (gesture.transform.translateH ?? 0) +
          (deltaX * loaded.transformed.size.width) /
            (this.baseDisplaySize()?.width ?? displayWidth),
        translateV:
          (gesture.transform.translateV ?? 0) +
          (deltaY * loaded.transformed.size.height) /
            (this.baseDisplaySize()?.height ?? displayHeight),
      });
      return;
    }

    this.applyCropperDelta(gesture.cropper, deltaX, deltaY, gesture.direction);
  }

  onPointerEnd(event: PointerEvent, commit: boolean): void {
    if (!this.activePointers.has(event.pointerId)) return;
    event.preventDefault();
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      typeof target.hasPointerCapture === 'function' &&
      target.hasPointerCapture(event.pointerId)
    ) {
      try {
        target.releasePointerCapture(event.pointerId);
      } catch {
        // The browser may already have released capture after pointerup.
      }
    }
    this.activePointers.delete(event.pointerId);
    if (this.activePointers.size > 0) return;
    this.pointerGesture = null;
    if (commit && this.resolvedConfig().autoCrop) void this.crop();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (this.resolvedConfig().disabled) return;
    if (/^[1-9]$/.test(event.key)) {
      this.stepSizeOverride.set(Number(event.key));
      event.preventDefault();
      return;
    }
    if (event.key === 'Home') {
      this.resetCropperPosition();
      event.preventDefault();
      return;
    }

    const step = this.effectiveStepSize() * (event.shiftKey ? 10 : 1);
    const delta = event.key === 'ArrowLeft'
      ? [-step, 0]
      : event.key === 'ArrowRight'
        ? [step, 0]
        : event.key === 'ArrowUp'
          ? [0, -step]
          : event.key === 'ArrowDown'
            ? [0, step]
            : null;
    if (!delta) return;
    this.applyCropperDelta(this.cropper(), delta[0] ?? 0, delta[1] ?? 0, 'move');
    event.preventDefault();
    if (this.resolvedConfig().autoCrop) void this.crop();
  }

  isStaticSize(): boolean {
    return this.resolvedConfig().cropperStaticWidth > 0 &&
      this.resolvedConfig().cropperStaticHeight > 0;
  }

  private applyCropperDelta(
    start: CropperPosition,
    deltaX: number,
    deltaY: number,
    direction: ResizeDirection,
  ): void {
    const imagePosition = this.imagePosition();
    const loaded = this.loadedImage();
    if (!imagePosition || !loaded) return;
    const boundsWidth = imagePosition.x2 - imagePosition.x1;
    const boundsHeight = imagePosition.y2 - imagePosition.y1;
    const transformedSize = getTransformedDimensions(
      loaded.transformed.size,
      this.resolvedTransform(),
    );
    const scaleX = boundsWidth / transformedSize.width;
    const scaleY = boundsHeight / transformedSize.height;
    const relativeStart = {
      x1: start.x1 - imagePosition.x1,
      y1: start.y1 - imagePosition.y1,
      x2: start.x2 - imagePosition.x1,
      y2: start.y2 - imagePosition.y1,
    };
    const config = this.resolvedConfig();
    const next = resizeCropperPosition(
      relativeStart,
      deltaX,
      deltaY,
      direction,
      { width: boundsWidth, height: boundsHeight },
      {
        aspectRatio: config.aspectRatio,
        maintainAspectRatio: config.maintainAspectRatio,
        ...(config.cropperMinWidth > 0
          ? { minWidth: config.cropperMinWidth * scaleX }
          : {}),
        ...(config.cropperMinHeight > 0
          ? { minHeight: config.cropperMinHeight * scaleY }
          : {}),
        ...(config.cropperMaxWidth > 0
          ? { maxWidth: config.cropperMaxWidth * scaleX }
          : {}),
        ...(config.cropperMaxHeight > 0
          ? { maxHeight: config.cropperMaxHeight * scaleY }
          : {}),
        staticSize: this.isStaticSize(),
      },
    );
    this.cropper.set({
      x1: next.x1 + imagePosition.x1,
      y1: next.y1 + imagePosition.y1,
      x2: next.x2 + imagePosition.x1,
      y2: next.y2 + imagePosition.y1,
    });
  }

  private resetCropperPosition(): void {
    const imagePosition = this.imagePosition();
    const loaded = this.loadedImage();
    if (!imagePosition || !loaded) return;
    const initialPosition = createInitialCropperPosition(
      {
        width: imagePosition.x2 - imagePosition.x1,
        height: imagePosition.y2 - imagePosition.y1,
      },
      getTransformedDimensions(loaded.transformed.size, this.resolvedTransform()),
      this.resolvedConfig(),
    );
    this.cropper.set({
      x1: initialPosition.x1 + imagePosition.x1,
      y1: initialPosition.y1 + imagePosition.y1,
      x2: initialPosition.x2 + imagePosition.x1,
      y2: initialPosition.y2 + imagePosition.y1,
    });
  }

  async crop(output?: OutputType): Promise<ImageCroppedEvent | null> {
    const loaded = this.loadedImage();
    const image = this.sourceImage()?.nativeElement;
    const imagePosition = this.imagePosition();
    if (
      !loaded ||
      !image ||
      !imagePosition ||
      !this.positionInitialized() ||
      this.loadStatus() === 'loading' ||
      this.resolvedConfig().disabled
    ) {
      this.error.set(new Error('The image and crop area must be ready before cropping.'));
      return null;
    }

    const options = {
      ...this.resolvedConfig(),
      ...(output ? { output } : {}),
    };
    const parsedOptions = CropperOptionsSchema.safeParse(options);
    if (!parsedOptions.success) {
      this.error.set(new Error(formatIssues(parsedOptions.error.issues)));
      return null;
    }
    const parsedTransform = this.transformResult();
    if (!parsedTransform.success) {
      this.error.set(new Error(formatIssues(parsedTransform.error.issues)));
      return null;
    }

    this.startCropImage.emit();
    try {
      const result = await this.cropEngine.crop({
        image,
        cropperPosition: this.cropper(),
        imagePosition,
        transform: parsedTransform.data,
        options: parsedOptions.data,
      });
      if (this.destroyRef.destroyed || this.loadedImage() !== loaded) {
        this.cropEngine.release(result);
        return null;
      }
      this.error.set(null);
      this.loadStatus.set('loaded');
      this.imageCropped.emit(result);
      return result;
    } catch (error) {
      this.error.set(toError(error));
      this.loadStatus.set('error');
      return null;
    }
  }

  release(result: ImageCroppedEvent): void {
    this.cropEngine.release(result);
  }

  private updateLayout(preserveCropper = false): void {
    const viewport = this.cropperViewport()?.nativeElement;
    const image = this.sourceImage()?.nativeElement;
    const loaded = this.loadedImage();
    if (!viewport || !image || !loaded) return;

    const viewportRect = viewport.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    if (imageRect.width <= 0 || imageRect.height <= 0) return;
    this.baseDisplaySize.set({ width: image.offsetWidth, height: image.offsetHeight });

    const nextImagePosition: CropperPosition = {
      x1: imageRect.left - viewportRect.left,
      y1: imageRect.top - viewportRect.top,
      x2: imageRect.right - viewportRect.left,
      y2: imageRect.bottom - viewportRect.top,
    };
    const previousImagePosition = this.imagePosition();
    this.imagePosition.set(nextImagePosition);

    if (!this.positionInitialized() || !previousImagePosition) {
      this.resetCropperPosition();
      this.positionInitialized.set(true);
      this.cropperReady.emit(loaded.transformed.size);
      return;
    }

    if (preserveCropper) return;

    const previousWidth = previousImagePosition.x2 - previousImagePosition.x1;
    const previousHeight = previousImagePosition.y2 - previousImagePosition.y1;
    if (previousWidth <= 0 || previousHeight <= 0) return;
    const scaleX = (nextImagePosition.x2 - nextImagePosition.x1) / previousWidth;
    const scaleY = (nextImagePosition.y2 - nextImagePosition.y1) / previousHeight;
    const current = this.cropper();
    this.cropper.set({
      x1: nextImagePosition.x1 + (current.x1 - previousImagePosition.x1) * scaleX,
      y1: nextImagePosition.y1 + (current.y1 - previousImagePosition.y1) * scaleY,
      x2: nextImagePosition.x1 + (current.x2 - previousImagePosition.x1) * scaleX,
      y2: nextImagePosition.y1 + (current.y2 - previousImagePosition.y1) * scaleY,
    });
  }

  private failLoad(error: Error): void {
    this.loadedImage.set(null);
    this.error.set(error);
    this.loadStatus.set('error');
    this.loadImageFailed.emit();
  }
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function formatIssues(
  issues: readonly { readonly path: PropertyKey[]; readonly message: string }[],
): string {
  return issues
    .map((issue) => `${issue.path.map(String).join('.') || 'configuration'}: ${issue.message}`)
    .join('; ');
}

function distance(first: ActivePointer, second: ActivePointer): number {
  return Math.hypot(second.x - first.x, second.y - first.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getTransformedDimensions(
  size: Dimensions,
  transform: ImageTransform,
): Dimensions {
  const scale = transform.scale ?? 1;
  const radians = ((transform.rotate ?? 0) * Math.PI) / 180;
  return {
    width: Math.max(
      1,
      Math.ceil(
        Math.abs(size.width * scale * Math.cos(radians)) +
          Math.abs(size.height * scale * Math.sin(radians)),
      ),
    ),
    height: Math.max(
      1,
      Math.ceil(
        Math.abs(size.width * scale * Math.sin(radians)) +
          Math.abs(size.height * scale * Math.cos(radians)),
      ),
    ),
  };
}
