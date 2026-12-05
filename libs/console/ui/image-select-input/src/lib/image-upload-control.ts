import {
  Component,
  computed,
  ElementRef,
  input,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
  DEFAULT_IMAGE_EDITOR_CONFIG,
  ImageEditorConfig,
  ImageEditorConfigSchema,
  ImageUploadInput,
  ImageUploadOptions,
  ImageUploadProgress,
} from '@lib/shared-domain';

@Component({
  selector: 'pos-console-ui-image-upload-control',
  templateUrl: './image-upload-control.html',
  styleUrl: './image-upload-control.css',
  imports: [MatButtonModule, MatIconModule],
})
export class ImageUploadControl implements OnDestroy {
  readonly config = input<ImageEditorConfig>(DEFAULT_IMAGE_EDITOR_CONFIG);
  readonly uploadImage =
    input.required<
      (image: ImageUploadInput, options?: ImageUploadOptions) => Promise<void>
    >();
  protected readonly file = signal<File | null>(null);
  protected readonly previewUrl = signal('');
  protected readonly aspect = signal('square');
  protected readonly resizePresetId = signal('');
  protected readonly zoom = signal(1);
  protected readonly horizontalPan = signal(0);
  protected readonly verticalPan = signal(0);
  protected readonly flipHorizontal = signal(false);
  protected readonly flipVertical = signal(false);
  protected readonly error = signal('');
  protected readonly processing = signal(false);
  protected readonly uploading = signal(false);
  protected readonly uploadProgress = signal(0);
  protected readonly uploadStage = signal<ImageUploadProgress['stage'] | null>(
    null,
  );
  protected readonly uploadFailed = signal(false);
  private uploadController: AbortController | null = null;
  private dragStart:
    | {
        pointerId: number;
        x: number;
        y: number;
        horizontalPan: number;
        verticalPan: number;
      }
    | undefined;
  protected readonly isBusy = computed(
    () => this.processing() || this.uploading(),
  );

  @ViewChild('fileInput') private fileInput?: ElementRef<HTMLInputElement>;

  protected readonly editorConfig = computed(() => {
    const result = ImageEditorConfigSchema.safeParse(this.config());
    return result.success ? result.data : DEFAULT_IMAGE_EDITOR_CONFIG;
  });

  protected readonly acceptedInputFormats = computed(() =>
    this.editorConfig().acceptedFormats.join(','),
  );

  protected readonly sourceLimitText = computed(() => {
    const megabytes = this.editorConfig().maxSourceBytes / 1024 / 1024;
    return `${Number.isInteger(megabytes) ? megabytes : megabytes.toFixed(1)} MB`;
  });

  protected readonly selectedAspectPreset = computed(
    () =>
      this.editorConfig().aspectPresets.find(
        (preset) => preset.id === this.aspect(),
      ) ?? this.editorConfig().aspectPresets[0],
  );

  protected readonly selectedResizePreset = computed(() =>
    this.editorConfig().resizePresets.find(
      (preset) => preset.id === this.resizePresetId(),
    ),
  );

  protected readonly previewAspectRatio = computed(() => {
    const resizePreset = this.selectedResizePreset();
    if (resizePreset) {
      return `${resizePreset.width} / ${resizePreset.height}`;
    }
    const preset = this.selectedAspectPreset();
    return `${preset.width} / ${preset.height}`;
  });

  protected readonly previewTransform = computed(() => {
    const horizontalScale = this.flipHorizontal() ? -1 : 1;
    const verticalScale = this.flipVertical() ? -1 : 1;
    return `translate(${this.horizontalPan()}%, ${this.verticalPan()}%) scale(${this.zoom() * horizontalScale}, ${this.zoom() * verticalScale})`;
  });

  protected toggleHorizontalFlip(): void {
    if (this.isBusy()) return;
    this.flipHorizontal.update((value) => !value);
  }

  protected toggleVerticalFlip(): void {
    if (this.isBusy()) return;
    this.flipVertical.update((value) => !value);
  }

  protected selectFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.loadFile(file, input);
  }

  private loadFile(file: File, input?: HTMLInputElement): void {
    this.error.set('');
    this.uploadFailed.set(false);
    this.uploadProgress.set(0);
    this.uploadStage.set(null);
    const editorConfig = this.editorConfig();
    if (!editorConfig.acceptedFormats.some((format) => format === file.type)) {
      this.error.set(
        `Choose one of: ${editorConfig.acceptedFormats
          .map((format) => format.replace('image/', '').toUpperCase())
          .join(', ')}.`,
      );
      if (input) input.value = '';
      return;
    }
    if (file.size > editorConfig.maxSourceBytes) {
      this.error.set(
        `The selected image must be no larger than ${this.sourceLimitText()}.`,
      );
      if (input) input.value = '';
      return;
    }

    const previousUrl = this.previewUrl();
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    this.file.set(file);
    this.previewUrl.set(URL.createObjectURL(file));
    this.resizePresetId.set('');
    this.zoom.set(1);
    this.horizontalPan.set(0);
    this.verticalPan.set(0);
    this.flipHorizontal.set(false);
    this.flipVertical.set(false);
    this.flipHorizontal.set(false);
    this.flipVertical.set(false);
  }

  protected onDragOver(event: DragEvent): void {
    if (this.isBusy()) return;
    event.preventDefault();
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    if (this.isBusy()) return;
    const file = event.dataTransfer?.files[0];
    if (file) this.loadFile(file);
  }

  protected setAspect(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (
      this.editorConfig().aspectPresets.some((preset) => preset.id === value)
    ) {
      this.aspect.set(value);
    }
  }

  protected setResizePreset(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (
      value === '' ||
      this.editorConfig().resizePresets.some((preset) => preset.id === value)
    ) {
      this.resizePresetId.set(value);
    }
  }

  protected setZoom(event: Event): void {
    this.zoom.set(Number((event.target as HTMLInputElement).value));
  }

  protected setHorizontalPan(event: Event): void {
    this.horizontalPan.set(Number((event.target as HTMLInputElement).value));
  }

  protected setVerticalPan(event: Event): void {
    this.verticalPan.set(Number((event.target as HTMLInputElement).value));
  }

  protected startCropDrag(event: PointerEvent): void {
    if (this.isBusy()) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);
    this.dragStart = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      horizontalPan: this.horizontalPan(),
      verticalPan: this.verticalPan(),
    };
    event.preventDefault();
  }

  protected moveCropDrag(event: PointerEvent): void {
    const dragStart = this.dragStart;
    if (!dragStart || dragStart.pointerId !== event.pointerId) return;
    const target = event.currentTarget as HTMLElement;
    const bounds = target.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    const horizontalDelta =
      ((event.clientX - dragStart.x) / bounds.width) * 200;
    const verticalDelta =
      ((event.clientY - dragStart.y) / bounds.height) * 200;
    this.horizontalPan.set(
      Math.max(-100, Math.min(100, dragStart.horizontalPan + horizontalDelta)),
    );
    this.verticalPan.set(
      Math.max(-100, Math.min(100, dragStart.verticalPan + verticalDelta)),
    );
  }

  protected endCropDrag(event: PointerEvent): void {
    if (this.dragStart?.pointerId !== event.pointerId) return;
    const target = event.currentTarget as HTMLElement;
    if (target.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
    this.dragStart = undefined;
  }

  protected moveCropFromKeyboard(event: KeyboardEvent): void {
    if (this.isBusy()) return;
    const step = event.shiftKey ? 10 : 2;
    let handled = true;
    switch (event.key) {
      case 'ArrowLeft':
        this.horizontalPan.set(
          Math.max(-100, this.horizontalPan() - step),
        );
        break;
      case 'ArrowRight':
        this.horizontalPan.set(
          Math.min(100, this.horizontalPan() + step),
        );
        break;
      case 'ArrowUp':
        this.verticalPan.set(Math.max(-100, this.verticalPan() - step));
        break;
      case 'ArrowDown':
        this.verticalPan.set(Math.min(100, this.verticalPan() + step));
        break;
      case 'Home':
        this.horizontalPan.set(0);
        this.verticalPan.set(0);
        break;
      default:
        handled = false;
    }
    if (handled) event.preventDefault();
  }

  protected resetCrop(): void {
    this.aspect.set(this.editorConfig().aspectPresets[0].id);
    this.resizePresetId.set('');
    this.zoom.set(1);
    this.horizontalPan.set(0);
    this.verticalPan.set(0);
  }

  protected cancelSelection(): void {
    this.uploadController?.abort();
    this.uploadController = null;
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewUrl.set('');
    this.file.set(null);
    this.error.set('');
    this.uploadFailed.set(false);
    this.uploadProgress.set(0);
    this.uploadStage.set(null);
    this.resetCrop();
    if (this.fileInput) this.fileInput.nativeElement.value = '';
  }

  protected async processImage(): Promise<void> {
    const file = this.file();
    if (!file || this.isBusy()) return;

    this.processing.set(true);
    this.error.set('');
    this.uploadFailed.set(false);
    this.uploadProgress.set(0);
    this.uploadStage.set('processing');
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const resizePreset = this.selectedResizePreset();
        const preset = this.selectedAspectPreset();
        const ratio = resizePreset
          ? resizePreset.width / resizePreset.height
          : preset.width / preset.height;
        const sourceRatio = bitmap.width / bitmap.height;
        const baseWidth =
          sourceRatio > ratio ? bitmap.height * ratio : bitmap.width;
        const baseHeight =
          sourceRatio > ratio ? bitmap.height : bitmap.width / ratio;
        const cropWidth = baseWidth / this.zoom();
        const cropHeight = baseHeight / this.zoom();
        const maxX = bitmap.width - cropWidth;
        const maxY = bitmap.height - cropHeight;
        const cropX = maxX / 2 + (this.horizontalPan() / 100) * (maxX / 2);
        const cropY = maxY / 2 + (this.verticalPan() / 100) * (maxY / 2);
        let width: number;
        let height: number;
        if (resizePreset) {
          width = resizePreset.width;
          height = resizePreset.height;
        } else {
          const maxDimension = this.editorConfig().output.maxDimension;
          const outputScale = Math.min(
            maxDimension / cropWidth,
            maxDimension / cropHeight,
          );
          width = Math.max(1, Math.round(cropWidth * outputScale));
          height = Math.max(1, Math.round(cropHeight * outputScale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing is unavailable.');
        context.save();
        if (this.flipHorizontal()) {
          context.translate(width, 0);
          context.scale(-1, 1);
        }
        if (this.flipVertical()) {
          context.translate(0, height);
          context.scale(1, -1);
        }
        context.drawImage(
          bitmap,
          cropX,
          cropY,
          cropWidth,
          cropHeight,
          0,
          0,
          width,
          height,
        );
        context.restore();
        const blob = await this.toEncodedBlob(canvas);
        if (blob.size > this.editorConfig().maxUploadBytes) {
          throw new Error(
            `The processed image is larger than ${(
              this.editorConfig().maxUploadBytes /
              1024 /
              1024
            ).toFixed(1)} MB.`,
          );
        }
        const dataUrl = await this.toDataUrl(blob);
        const uploadInput: ImageUploadInput = {
          fileName: file.name,
          contentType:
            blob.type === 'image/png'
              ? 'image/png'
              : blob.type === 'image/jpeg'
                ? 'image/jpeg'
                : 'image/webp',
          dataUrl,
          sizeBytes: blob.size,
          width,
          height,
        };
        this.uploading.set(true);
        this.uploadStage.set('uploading');
        this.uploadController = new AbortController();
        await this.uploadImage()(uploadInput, {
          signal: this.uploadController.signal,
          onProgress: (progress) => {
            this.uploadProgress.set(progress.progress);
            this.uploadStage.set(progress.stage);
          },
        });
        this.cancelSelection();
      } finally {
        bitmap.close();
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        this.error.set('Upload canceled.');
        this.uploadFailed.set(false);
        this.uploadProgress.set(0);
        this.uploadStage.set(null);
        return;
      }
      this.error.set(
        error instanceof Error ? error.message : 'Unable to process image.',
      );
      this.uploadFailed.set(true);
    } finally {
      this.processing.set(false);
      this.uploading.set(false);
    }
  }

  private toEncodedBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    const output = this.editorConfig().output;
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Unable to resize the selected image.'));
            return;
          }
          resolve(blob);
        },
        output.format,
        output.quality,
      );
    });
  }

  private toDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        if (typeof reader.result !== 'string') {
          reject(new Error('Unable to read the processed image.'));
          return;
        }
        resolve(reader.result);
      });
      reader.addEventListener('error', () =>
        reject(
          reader.error ?? new Error('Unable to read the processed image.'),
        ),
      );
      reader.readAsDataURL(blob);
    });
  }

  ngOnDestroy(): void {
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
  }
}
