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
  IMAGE_OUTPUT_MAX_DIMENSION,
  ImageUploadInput,
  ImageUploadOptions,
  ImageUploadProgress,
  MAX_IMAGE_UPLOAD_BYTES,
} from '@lib/shared-domain';

const MAX_SOURCE_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
type CropAspect = 'square' | 'landscape' | 'portrait';

@Component({
  selector: 'pos-console-ui-image-upload-control',
  templateUrl: './image-upload-control.html',
  styleUrl: './image-upload-control.css',
  imports: [MatButtonModule, MatIconModule],
})
export class ImageUploadControl implements OnDestroy {
  readonly uploadImage =
    input.required<
      (image: ImageUploadInput, options?: ImageUploadOptions) => Promise<void>
    >();
  protected readonly file = signal<File | null>(null);
  protected readonly previewUrl = signal('');
  protected readonly aspect = signal<CropAspect>('square');
  protected readonly zoom = signal(1);
  protected readonly horizontalPan = signal(0);
  protected readonly verticalPan = signal(0);
  protected readonly error = signal('');
  protected readonly processing = signal(false);
  protected readonly uploading = signal(false);
  protected readonly uploadProgress = signal(0);
  protected readonly uploadStage = signal<ImageUploadProgress['stage'] | null>(
    null,
  );
  protected readonly uploadFailed = signal(false);
  private uploadController: AbortController | null = null;
  protected readonly isBusy = computed(
    () => this.processing() || this.uploading(),
  );

  @ViewChild('fileInput') private fileInput?: ElementRef<HTMLInputElement>;

  protected readonly previewAspectRatio = computed(() => {
    switch (this.aspect()) {
      case 'landscape':
        return '4 / 3';
      case 'portrait':
        return '3 / 4';
      default:
        return '1 / 1';
    }
  });

  protected readonly previewTransform = computed(
    () =>
      `translate(${this.horizontalPan()}%, ${this.verticalPan()}%) scale(${this.zoom()})`,
  );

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
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      this.error.set('Choose a JPG, PNG, or WebP image.');
      if (input) input.value = '';
      return;
    }
    if (file.size > MAX_SOURCE_IMAGE_BYTES) {
      this.error.set('The selected image must be no larger than 5 MB.');
      if (input) input.value = '';
      return;
    }

    const previousUrl = this.previewUrl();
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    this.file.set(file);
    this.previewUrl.set(URL.createObjectURL(file));
    this.zoom.set(1);
    this.horizontalPan.set(0);
    this.verticalPan.set(0);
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
    if (value === 'square' || value === 'landscape' || value === 'portrait') {
      this.aspect.set(value);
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

  protected resetCrop(): void {
    this.aspect.set('square');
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
        const ratio =
          this.aspect() === 'landscape'
            ? 4 / 3
            : this.aspect() === 'portrait'
              ? 3 / 4
              : 1;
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
        const outputScale = Math.min(
          IMAGE_OUTPUT_MAX_DIMENSION / cropWidth,
          IMAGE_OUTPUT_MAX_DIMENSION / cropHeight,
        );
        const width = Math.max(1, Math.round(cropWidth * outputScale));
        const height = Math.max(1, Math.round(cropHeight * outputScale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing is unavailable.');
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
        const blob = await this.toWebpBlob(canvas);
        if (blob.size > MAX_IMAGE_UPLOAD_BYTES) {
          throw new Error('The processed image is larger than 8 MB.');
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

  private toWebpBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Unable to resize the selected image.'));
            return;
          }
          resolve(blob);
        },
        'image/webp',
        0.86,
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
