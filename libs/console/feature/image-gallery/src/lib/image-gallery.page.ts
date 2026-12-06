import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NotificationService } from '@lib/console-core';
import {
  ImageFolderRepo,
  ImagePresetsStore,
  ImageStorageRepo,
  ProductCategoryRepo,
  ProductRepo,
} from '@lib/console-data-access';
import type { ConfirmDialogData } from '@lib/console-ui-confirmation-dialog';
import {
  DEFAULT_IMAGE_EDITOR_CONFIG,
  ImageEditorConfigSchema,
  MAX_SOURCE_IMAGE_BYTES,
  type ImageFolder,
  type ImagePreset,
  type ImageUploadInput,
  type ImageUploadOptions,
  type ImageUploadProgress,
  type ProductCategoryQuery,
  type ProductQuery,
} from '@lib/shared-domain';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
} from '@lib/shared-ui';
import { ImageCropperDialogService } from '@lib/shared-ui-image-cropper/dialog';
import { firstValueFrom } from 'rxjs';

import {
  filterGalleryImages,
  getGalleryFolderId,
  getGalleryImageName,
  isUploadedGalleryImage,
  type GalleryFolderSelection,
} from './image-gallery.helpers';

type GalleryLayout = 'grid' | 'list';
type UploadStatus =
  | 'queued'
  | 'processing'
  | 'uploading'
  | 'complete'
  | 'failed'
  | 'cancelled';

interface UploadTask {
  readonly id: string;
  readonly file: File;
  readonly folderId?: string;
  readonly status: UploadStatus;
  readonly progress: number;
  readonly error?: string;
}

const IMAGE_CONFIG_RESULT = ImageEditorConfigSchema.safeParse(
  DEFAULT_IMAGE_EDITOR_CONFIG,
);
if (!IMAGE_CONFIG_RESULT.success) {
  throw new Error('The default image editor configuration is invalid.');
}
const IMAGE_CONFIG = IMAGE_CONFIG_RESULT.data;
const REFERENCE_PAGE_SIZE = 100;

@Component({
  selector: 'pos-console-feature-image-gallery',
  templateUrl: './image-gallery.page.html',
  styleUrl: './image-gallery.page.css',
  imports: [
    DatePipe,
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    PageHeader,
    PosCyberSurfaceDirective,
  ],
})
export class ImageGalleryPage {
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly cropper = inject(ImageCropperDialogService);
  private readonly notify = inject(NotificationService);
  private readonly imageFolderRepo = inject(ImageFolderRepo);
  private readonly imageStorage = inject(ImageStorageRepo);
  private readonly productRepo = inject(ProductRepo);
  private readonly categoryRepo = inject(ProductCategoryRepo);

  readonly store = inject(ImagePresetsStore);
  private readonly fileInput =
    viewChild<ElementRef<HTMLInputElement>>('fileInput');

  readonly folder = signal<GalleryFolderSelection>({ kind: 'all' });
  readonly folders = signal<ImageFolder[]>([]);
  readonly folderFormOpen = signal(false);
  readonly newFolderName = signal('');
  readonly folderError = signal<string | null>(null);
  readonly isCreatingFolder = signal(false);
  readonly search = signal('');
  readonly layout = signal<GalleryLayout>('grid');
  readonly selectedImageId = signal<string | null>(null);
  readonly uploads = signal<UploadTask[]>([]);
  readonly queueCollapsed = signal(false);
  readonly dragDepth = signal(0);
  readonly imageErrors = signal<ReadonlySet<string>>(new Set());
  private readonly controllers = new Map<string, AbortController>();

  readonly images = computed(() =>
    filterGalleryImages(this.store.items(), this.folder(), this.search()),
  );
  readonly folderCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const image of this.store.items()) {
      const folderId = getGalleryFolderId(image);
      if (folderId) counts.set(folderId, (counts.get(folderId) ?? 0) + 1);
    }
    return counts;
  });
  readonly selectedFolderName = computed(() => {
    const selected = this.folder();
    if (selected.kind === 'custom') {
      return (
        this.folders().find((item) => item.id === selected.id)?.name ?? 'Folder'
      );
    }
    switch (selected.kind) {
      case 'all':
        return 'All images';
      case 'uploads':
        return 'My uploads';
      case 'library':
        return 'Seed library';
      case 'unfiled':
        return 'Unfiled';
    }
  });
  readonly uploadDestinationName = computed(() => {
    const selected = this.folder();
    return selected.kind === 'custom' ? this.selectedFolderName() : 'Unfiled';
  });
  readonly selectedImage = computed(
    () =>
      this.images().find((image) => image.id === this.selectedImageId()) ??
      this.images()[0] ??
      null,
  );
  readonly totalImages = computed(
    () =>
      this.store.items().filter((image) => Boolean(image.url?.trim())).length,
  );
  readonly uploadCount = computed(
    () => this.store.items().filter(isUploadedGalleryImage).length,
  );
  readonly libraryCount = computed(
    () =>
      this.store.items().filter((image) => !isUploadedGalleryImage(image))
        .length,
  );
  readonly unfiledUploadCount = computed(
    () =>
      this.store
        .items()
        .filter(
          (image) =>
            isUploadedGalleryImage(image) && !getGalleryFolderId(image),
        ).length,
  );
  readonly finishedUploadCount = computed(
    () =>
      this.uploads().filter((task) =>
        ['complete', 'failed', 'cancelled'].includes(task.status),
      ).length,
  );

  constructor() {
    void this.loadFolders();
    this.destroyRef.onDestroy(() => {
      for (const controller of this.controllers.values()) controller.abort();
      this.controllers.clear();
    });
  }

  readonly imageName = getGalleryImageName;

  selectFolder(folder: GalleryFolderSelection): void {
    this.folder.set(folder);
    this.selectedImageId.set(null);
  }

  isFolderSelected(id: string): boolean {
    const selected = this.folder();
    return selected.kind === 'custom' && selected.id === id;
  }

  folderCount(id: string): number {
    return this.folderCounts().get(id) ?? 0;
  }

  openFolderForm(): void {
    this.newFolderName.set('');
    this.folderError.set(null);
    this.folderFormOpen.set(true);
  }

  closeFolderForm(): void {
    this.folderFormOpen.set(false);
    this.folderError.set(null);
  }

  setNewFolderName(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.newFolderName.set(target.value);
      this.folderError.set(null);
    }
  }

  async createFolder(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.newFolderName().trim();
    if (!name || this.isCreatingFolder()) return;

    this.isCreatingFolder.set(true);
    this.folderError.set(null);
    try {
      const folder = await this.imageFolderRepo.create({ name });
      this.folders.update((folders) =>
        [...folders, folder].sort((a, b) => a.name.localeCompare(b.name)),
      );
      this.selectFolder({ kind: 'custom', id: folder.id });
      this.folderFormOpen.set(false);
      this.newFolderName.set('');
      this.notify.success(`Created folder "${folder.name}".`);
    } catch (error) {
      this.folderError.set(
        error instanceof Error ? error.message : 'Could not create folder.',
      );
      this.notify.error(error);
    } finally {
      this.isCreatingFolder.set(false);
    }
  }

  setSearch(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) this.search.set(target.value);
  }

  openFilePicker(): void {
    this.fileInput()?.nativeElement.click();
  }

  onFileInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    this.addFiles(Array.from(target.files ?? []));
    target.value = '';
  }

  onDragEnter(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth.update((depth) => depth + 1);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth.update((depth) => Math.max(0, depth - 1));
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth.set(0);
    this.addFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  onImageError(imageId: string): void {
    this.imageErrors.update((errors) => new Set([...errors, imageId]));
  }

  async cropImage(image: ImagePreset): Promise<void> {
    const sourceUrl = image.url?.trim();
    if (!sourceUrl) return;

    try {
      const response = await fetch(sourceUrl, { mode: 'cors' });
      if (!response.ok) {
        throw new Error(`Could not load image (${response.status}).`);
      }
      const sourceBlob = await response.blob();
      if (!sourceBlob.type.startsWith('image/')) {
        throw new Error('The selected item is not a supported image.');
      }
      const sourceFile = new File([sourceBlob], getGalleryImageName(image), {
        type: sourceBlob.type,
      });
      const result = await firstValueFrom(
        this.cropper
          .open({
            dialogTitle: `Crop ${getGalleryImageName(image)}`,
            imageFile: sourceFile,
            aspectRatio: null,
            format: 'webp',
            maxSourceBytes: MAX_SOURCE_IMAGE_BYTES,
          })
          .afterClosed(),
      );
      if (!result) return;

      const extension = result.format === 'jpeg' ? 'jpg' : result.format;
      const name = `${getGalleryImageName(image).replace(/\.[^.]+$/, '')}-edited.${extension}`;
      const editedFile = new File([result.blob], name, {
        type: result.blob.type || `image/${result.format}`,
      });
      this.addFiles([editedFile]);
    } catch (error) {
      this.notify.error(error);
    }
  }

  async removeImage(image: ImagePreset): Promise<void> {
    try {
      const isStoredUpload =
        image.imagePath?.startsWith('mock/images/') ?? false;
      const { ConfirmationDialog } =
        await import('@lib/console-ui-confirmation-dialog');
      const data: ConfirmDialogData = {
        title: 'Remove this image?',
        subtitle: 'This action cannot be undone',
        message: `Remove "${getGalleryImageName(image)}" from the image gallery?`,
        confirmText: 'Remove image',
        cancelText: 'Keep image',
        tone: 'danger',
        icon: 'delete',
      };
      const confirmed = await firstValueFrom(
        this.dialog
          .open(ConfirmationDialog, {
            width: '480px',
            maxWidth: '96vw',
            panelClass: 'pos-cyber-dialog',
            backdropClass: 'pos-dialog-backdrop-blur',
            data,
          })
          .afterClosed(),
      );
      if (confirmed !== true) return;

      const imagePath = image.imagePath;
      if (isStoredUpload && imagePath && (await this.isReferenced(imagePath))) {
        throw new Error(
          'This image is used by a product or category. Remove that reference before deleting the stored image.',
        );
      }

      await this.store.removeItem(image.id);
      if (isStoredUpload && imagePath) {
        await this.imageStorage.remove(imagePath);
      }
      if (this.selectedImageId() === image.id) this.selectedImageId.set(null);
      this.notify.success('Image removed from the gallery.');
    } catch (error) {
      this.notify.error(error);
    }
  }

  cancelUpload(taskId: string): void {
    this.controllers.get(taskId)?.abort();
  }

  retryUpload(taskId: string): void {
    const task = this.uploads().find((item) => item.id === taskId);
    if (!task || !['failed', 'cancelled'].includes(task.status)) return;
    this.updateUpload(taskId, {
      status: 'queued',
      progress: 0,
      error: undefined,
    });
    void this.processUpload(taskId, task.file, task.folderId);
  }

  removeUpload(taskId: string): void {
    if (this.controllers.has(taskId)) return;
    this.uploads.update((tasks) => tasks.filter((task) => task.id !== taskId));
  }

  clearFinishedUploads(): void {
    this.uploads.update((tasks) =>
      tasks.filter(
        (task) => !['complete', 'failed', 'cancelled'].includes(task.status),
      ),
    );
  }

  private addFiles(files: readonly File[]): void {
    const imageFiles = files.filter((file) => file.type.startsWith('image/'));
    const rejectedCount = files.length - imageFiles.length;
    if (rejectedCount > 0) {
      this.notify.warning(
        `${rejectedCount} non-image file${rejectedCount === 1 ? ' was' : 's were'} ignored.`,
      );
    }
    if (imageFiles.length === 0) return;

    const selectedFolder = this.folder();
    const folderId =
      selectedFolder.kind === 'custom' ? selectedFolder.id : undefined;
    const tasks = imageFiles.map((file): UploadTask => ({
      id: crypto.randomUUID(),
      file,
      ...(folderId ? { folderId } : {}),
      status: 'queued',
      progress: 0,
    }));
    this.uploads.update((current) => [...current, ...tasks]);
    for (const task of tasks) {
      void this.processUpload(task.id, task.file, task.folderId);
    }
  }

  private async processUpload(
    taskId: string,
    file: File,
    folderId?: string,
  ): Promise<void> {
    const controller = new AbortController();
    this.controllers.set(taskId, controller);
    let uploadedPath: string | null = null;
    this.updateUpload(taskId, { status: 'processing', progress: 1 });

    try {
      const input = await prepareImageUpload(
        file,
        controller.signal,
        (progress) =>
          this.updateUpload(taskId, {
            status: 'processing',
            progress,
          }),
      );
      this.updateUpload(taskId, { status: 'uploading', progress: 55 });
      const options: ImageUploadOptions = {
        signal: controller.signal,
        ...(folderId ? { folderId } : {}),
        onProgress: (progress) =>
          this.updateForUploadProgress(taskId, progress),
      };
      const asset = await this.imageStorage.upload(input, options);
      uploadedPath = asset.imagePath;
      const image = await this.store.addItem({
        label: asset.fileName,
        imagePath: asset.imagePath,
        url: asset.previewUrl,
      });
      this.selectedImageId.set(image.id);
      this.updateUpload(taskId, {
        status: 'complete',
        progress: 100,
      });
    } catch (error) {
      if (uploadedPath) {
        try {
          await this.imageStorage.remove(uploadedPath);
        } catch (cleanupError) {
          this.notify.error(
            new AggregateError(
              [error, cleanupError],
              'Image upload failed and its temporary file could not be removed.',
            ),
          );
        }
      }
      if (controller.signal.aborted) {
        this.updateUpload(taskId, {
          status: 'cancelled',
          progress: 0,
          error: 'Upload cancelled',
        });
      } else {
        this.updateUpload(taskId, {
          status: 'failed',
          error: errorMessage(error),
        });
        this.notify.error(error);
      }
    } finally {
      this.controllers.delete(taskId);
    }
  }

  private updateForUploadProgress(
    taskId: string,
    progress: ImageUploadProgress,
  ): void {
    const percent = Math.min(99, 55 + Math.round(progress.progress * 0.44));
    this.updateUpload(taskId, {
      status: 'uploading',
      progress: percent,
    });
  }

  private updateUpload(
    taskId: string,
    update: Partial<Omit<UploadTask, 'id' | 'file'>>,
  ): void {
    this.uploads.update((tasks) =>
      tasks.map((task) => (task.id === taskId ? { ...task, ...update } : task)),
    );
  }

  private async loadFolders(): Promise<void> {
    try {
      this.folders.set(await this.imageFolderRepo.list());
    } catch (error) {
      this.notify.error(error);
    }
  }

  private async isReferenced(imagePath: string): Promise<boolean> {
    const productQuery: ProductQuery = {
      search: '',
      pageIndex: 0,
      pageSize: REFERENCE_PAGE_SIZE,
      sort: 'createdAt',
      categoryIds: [],
      visibility: 'all',
    };
    for (let pageIndex = 0; ; pageIndex += 1) {
      const page = await this.productRepo.list({
        ...productQuery,
        pageIndex,
      });
      if (
        page.items.some(
          (product) =>
            product.imagePath === imagePath || product.imageUrl === imagePath,
        )
      ) {
        return true;
      }
      if ((pageIndex + 1) * REFERENCE_PAGE_SIZE >= page.total) break;
    }

    const categoryQuery: ProductCategoryQuery = {
      search: '',
      pageIndex: 0,
      pageSize: REFERENCE_PAGE_SIZE,
      sort: 'createdAt',
      visibility: 'all',
    };
    for (let pageIndex = 0; ; pageIndex += 1) {
      const page = await this.categoryRepo.list({
        ...categoryQuery,
        pageIndex,
      });
      if (
        page.items.some(
          (category) =>
            category.imagePath === imagePath || category.imageUrl === imagePath,
        )
      ) {
        return true;
      }
      if ((pageIndex + 1) * REFERENCE_PAGE_SIZE >= page.total) break;
    }
    return false;
  }
}

async function prepareImageUpload(
  file: File,
  signal: AbortSignal,
  reportProgress: (progress: number) => void,
): Promise<ImageUploadInput> {
  if (!IMAGE_CONFIG.acceptedFormats.some((format) => format === file.type)) {
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  }
  if (file.size > IMAGE_CONFIG.maxSourceBytes) {
    throw new Error('This image exceeds the 5 MB source file limit.');
  }
  if (signal.aborted) throw abortError();
  reportProgress(8);

  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  try {
    if (signal.aborted) throw abortError();
    reportProgress(28);
    const scale = Math.min(
      1,
      IMAGE_CONFIG.output.maxDimension / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The browser could not process this image.');
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error('The browser could not encode this image.')),
        IMAGE_CONFIG.output.format,
        IMAGE_CONFIG.output.quality,
      );
    });
    if (signal.aborted) throw abortError();
    if (blob.type !== IMAGE_CONFIG.output.format) {
      throw new Error('This browser could not encode the image as WebP.');
    }
    if (blob.size > IMAGE_CONFIG.maxUploadBytes) {
      throw new Error('The processed image exceeds the 8 MB upload limit.');
    }
    reportProgress(45);

    const dataUrl = await readAsDataUrl(blob, signal);
    reportProgress(54);
    return {
      fileName: outputFileName(file.name),
      contentType: IMAGE_CONFIG.output.format,
      dataUrl,
      sizeBytes: blob.size,
      width,
      height,
    };
  } finally {
    bitmap.close();
  }
}

function readAsDataUrl(blob: Blob, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const cleanup = (): void => {
      signal.removeEventListener('abort', onAbort);
      reader.removeEventListener('load', onLoad);
      reader.removeEventListener('error', onError);
      reader.removeEventListener('abort', onReaderAbort);
    };
    const onAbort = (): void => reader.abort();
    const onLoad = (): void => {
      cleanup();
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('The browser could not read this image.'));
    };
    const onError = (): void => {
      cleanup();
      reject(
        reader.error ?? new Error('The browser could not read this image.'),
      );
    };
    const onReaderAbort = (): void => {
      cleanup();
      reject(abortError());
    };

    if (signal.aborted) {
      reject(abortError());
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
    reader.addEventListener('load', onLoad, { once: true });
    reader.addEventListener('error', onError, { once: true });
    reader.addEventListener('abort', onReaderAbort, { once: true });
    reader.readAsDataURL(blob);
  });
}

function outputFileName(name: string): string {
  const withoutExtension = name.replace(/\.[^.]+$/, '').trim() || 'image';
  return `${withoutExtension.slice(0, 250)}.webp`;
}

function abortError(): DOMException {
  return new DOMException('The image upload was cancelled.', 'AbortError');
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected upload error';
}
