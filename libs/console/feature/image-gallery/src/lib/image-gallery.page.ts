import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
} from '@lib/console-core';
import {
  AuthRepo,
  ImagePresetsStore,
  ImageStorageRepo,
  ImageTagRepo,
  ProductCategoryRepo,
  ProductRepo,
} from '@lib/console-data-access';
import {
  DEFAULT_IMAGE_EDITOR_CONFIG,
  DEFAULT_IMAGE_TAG_COLOR,
  ImageEditorConfigSchema,
  MAX_SOURCE_IMAGE_BYTES,
  type ImageTag,
  type ImagePreset,
  type ImageUploadInput,
  type ImageUploadOptions,
  type ImageUploadProgress,
  type ProductCategoryQuery,
  type ProductQuery,
} from '@lib/console-domain';
import type { ConfirmDialogData } from '@lib/console-ui-confirmation-dialog';
import { SimpleSearch } from '@lib/console-ui-simple-search';
import { SimpleTabs, type TabOptions } from '@lib/console-ui-simple-tabs';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCascadeItemDirective,
  PosCyberSurfaceDirective,
  PosInteractiveCardDirective,
  ViewLayout,
} from '@lib/shared-ui-common';
import {
  ImageCropperDialogService,
  type ImageCropperDialogTranslations,
} from '@lib/shared-ui-image-cropper/dialog';
import { firstValueFrom } from 'rxjs';

import {
  filterGalleryImages,
  getGalleryImageName,
  isUploadedGalleryImage,
  type GalleryTagSelection,
} from './image-gallery.helpers';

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
  readonly tagIds: readonly string[];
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
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTooltipModule,
    NgTemplateOutlet,
    PageHeader,
    PosCascadeItemDirective,
    PosCyberSurfaceDirective,
    PosInteractiveCardDirective,
    SimpleSearch,
    SimpleTabs,
  ],
})
export class ImageGalleryPage {
  private readonly destroyRef = inject(DestroyRef);
  private readonly bottomSheet = inject(MatBottomSheet);
  private readonly breakpoint = inject(BreakpointService);
  private readonly dialog = inject(MatDialog);
  private readonly cropper = inject(ImageCropperDialogService);
  private readonly notify = inject(NotificationService);
  protected readonly i18n = inject(LocalizationService);
  private readonly imageTagRepo = inject(ImageTagRepo);
  private readonly imageStorage = inject(ImageStorageRepo);
  private readonly productRepo = inject(ProductRepo);
  private readonly categoryRepo = inject(ProductCategoryRepo);

  readonly store = inject(ImagePresetsStore);
  private readonly auth = inject(AuthRepo);
  private readonly fileInput =
    viewChild<ElementRef<HTMLInputElement>>('fileInput');
  private readonly inspectorSheetTemplate =
    viewChild<TemplateRef<unknown>>('inspectorTemplate');
  readonly inspectorSheetOpen = signal(false);

  readonly sidebarCollapsed = signal(false);
  readonly isSidebarCollapsed = computed(
    () => this.sidebarCollapsed() && this.breakpoint.md(),
  );
  readonly tagFilter = signal<GalleryTagSelection>({ kind: 'all' });
  readonly tags = signal<ImageTag[]>([]);
  readonly tagFormOpen = signal(false);
  readonly newTagName = signal('');
  readonly newTagColor = signal(DEFAULT_IMAGE_TAG_COLOR);
  readonly tagError = signal<string | null>(null);
  readonly isCreatingTag = signal(false);
  readonly isUpdatingTagColor = signal(false);
  readonly tagToAdd = signal('');
  readonly isUpdatingImageTags = signal(false);
  readonly search = signal('');
  readonly layout = signal<ViewLayout>('grid');
  readonly layoutOptions = computed<TabOptions<ViewLayout>>(() => [
    {
      label: this.i18n.t('console.gallery.grid'),
      value: 'grid',
      icon: 'grid_view',
    },
    {
      label: this.i18n.t('console.gallery.list'),
      value: 'compact',
      icon: 'view_list',
    },
  ]);
  readonly selectedImageId = signal<string | null>(null);
  readonly uploads = signal<UploadTask[]>([]);
  readonly queueCollapsed = signal(false);
  readonly dragDepth = signal(0);
  readonly imageErrors = signal<ReadonlySet<string>>(new Set());
  private readonly controllers = new Map<string, AbortController>();
  private tagLoadRevision = 0;

  readonly images = computed(() =>
    filterGalleryImages(
      this.store.items(),
      this.tagFilter(),
      this.search(),
      this.tags(),
    ),
  );
  readonly tagCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const image of this.store.items()) {
      if (!image.url?.trim()) continue;
      for (const tagId of image.tagIds ?? []) {
        counts.set(tagId, (counts.get(tagId) ?? 0) + 1);
      }
    }
    return counts;
  });
  readonly selectedTagName = computed(() => {
    const selected = this.tagFilter();
    if (selected.kind === 'tag') {
      return (
        this.tags().find((tag) => tag.id === selected.id)?.name ??
        this.i18n.t('console.common.tag')
      );
    }
    switch (selected.kind) {
      case 'all':
        return this.i18n.t('console.gallery.allImages');
      case 'uploads':
        return this.i18n.t('console.gallery.myUploads');
      case 'library':
        return this.i18n.t('console.gallery.seedLibrary');
      case 'untagged':
        return this.i18n.t('console.gallery.untagged');
    }
  });
  readonly uploadTagName = computed(() => {
    const selected = this.tagFilter();
    return selected.kind === 'tag'
      ? this.selectedTagName()
      : this.i18n.t('console.gallery.untagged');
  });
  readonly selectedImage = computed(
    () =>
      this.images().find((image) => image.id === this.selectedImageId()) ??
      this.images()[0] ??
      null,
  );
  readonly selectedPreview = computed(() => {
    const image = this.selectedImage();
    return image ? [image] : [];
  });
  readonly totalImages = computed(
    () =>
      this.store.items().filter((image) => Boolean(image.url?.trim())).length,
  );
  readonly uploadCount = computed(
    () =>
      this.store
        .items()
        .filter(
          (image) =>
            Boolean(image.url?.trim()) && isUploadedGalleryImage(image),
        ).length,
  );
  readonly libraryCount = computed(
    () =>
      this.store
        .items()
        .filter(
          (image) =>
            Boolean(image.url?.trim()) && !isUploadedGalleryImage(image),
        ).length,
  );
  readonly untaggedImageCount = computed(
    () =>
      this.store
        .items()
        .filter((image) => Boolean(image.url?.trim()) && !image.tagIds?.length)
        .length,
  );
  readonly finishedUploadCount = computed(
    () =>
      this.uploads().filter((task) =>
        ['complete', 'failed', 'cancelled'].includes(task.status),
      ).length,
  );

  constructor() {
    let lastScopeKey: string | null | undefined;
    effect(() => {
      const userId = this.auth.currentUser()?.id ?? null;
      const workspaceId = this.auth.activeWorkspaceId();
      const scopeKey =
        userId && workspaceId ? `${userId}:${workspaceId}` : null;
      if (scopeKey === lastScopeKey) return;
      lastScopeKey = scopeKey;
      const revision = ++this.tagLoadRevision;
      this.tags.set([]);
      this.tagFilter.set({ kind: 'all' });
      this.search.set('');
      this.selectedImageId.set(null);
      this.tagToAdd.set('');
      if (userId && workspaceId) {
        void this.loadTags(userId, workspaceId, revision);
      }
    });
    effect(() => {
      if (this.breakpoint.md() && this.inspectorSheetOpen()) {
        this.closeInspectorSheet();
      }
    });
    this.destroyRef.onDestroy(() => {
      if (this.inspectorSheetOpen()) this.bottomSheet.dismiss();
      for (const controller of this.controllers.values()) controller.abort();
      this.controllers.clear();
    });
  }

  readonly imageName = getGalleryImageName;

  selectTagFilter(selection: GalleryTagSelection): void {
    this.closeTagForm();
    this.tagFilter.set(selection);
    this.selectedImageId.set(null);
    this.tagToAdd.set('');
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  selectImage(id: string): void {
    this.selectedImageId.set(id);
    this.tagToAdd.set('');
    if (!this.breakpoint.md()) this.openInspectorSheet();
  }

  closeInspectorSheet(): void {
    if (this.inspectorSheetOpen()) this.bottomSheet.dismiss();
  }

  private openInspectorSheet(): void {
    const template = this.inspectorSheetTemplate();
    if (!template || this.inspectorSheetOpen()) return;

    const ref = this.bottomSheet.open(template, {
      ariaLabel: this.i18n.t('console.gallery.selected'),
      panelClass: 'gallery-inspector-sheet-container',
    });
    this.inspectorSheetOpen.set(true);
    ref.afterDismissed().subscribe(() => {
      this.inspectorSheetOpen.set(false);
    });
  }

  isTagFilterSelected(id: string): boolean {
    const selected = this.tagFilter();
    return selected.kind === 'tag' && selected.id === id;
  }

  tagCount(id: string): number {
    return this.tagCounts().get(id) ?? 0;
  }

  openTagForm(): void {
    this.sidebarCollapsed.set(false);
    this.newTagName.set('');
    this.newTagColor.set(DEFAULT_IMAGE_TAG_COLOR);
    this.tagError.set(null);
    this.tagFormOpen.set(true);
  }

  closeTagForm(): void {
    this.tagFormOpen.set(false);
    this.tagError.set(null);
  }

  setNewTagName(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.newTagName.set(target.value);
      this.tagError.set(null);
    }
  }

  setNewTagColor(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.newTagColor.set(target.value);
    }
  }

  async createTag(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.newTagName().trim();
    if (!name || this.isCreatingTag()) return;

    this.isCreatingTag.set(true);
    this.tagError.set(null);
    try {
      const tag = await this.imageTagRepo.create({
        name,
        color: this.newTagColor(),
      });
      this.tags.update((tags) =>
        [...tags, tag].sort((a, b) => a.name.localeCompare(b.name)),
      );
      this.closeTagForm();
      this.newTagName.set('');
      this.newTagColor.set(DEFAULT_IMAGE_TAG_COLOR);
      this.notify.success(
        this.i18n.t('console.gallery.tagCreated', { name: tag.name }),
      );
    } catch (error) {
      this.tagError.set(
        error instanceof Error
          ? error.message
          : this.i18n.t('console.gallery.createTagError'),
      );
      this.notify.error(error);
    } finally {
      this.isCreatingTag.set(false);
    }
  }

  async updateTagColor(tag: ImageTag, event: Event): Promise<void> {
    const target = event.target;
    if (
      !(target instanceof HTMLInputElement) ||
      target.value === tag.color ||
      this.isUpdatingTagColor()
    ) {
      return;
    }

    this.isUpdatingTagColor.set(true);
    try {
      const updated = await this.imageTagRepo.updateColor(tag.id, {
        color: target.value,
      });
      this.tags.update((tags) =>
        tags.map((current) => (current.id === updated.id ? updated : current)),
      );
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.isUpdatingTagColor.set(false);
    }
  }

  assignedTags(image: ImagePreset): ImageTag[] {
    const assignedIds = new Set(image.tagIds ?? []);
    return this.tags().filter((tag) => assignedIds.has(tag.id));
  }

  availableTags(image: ImagePreset): ImageTag[] {
    const assignedIds = new Set(image.tagIds ?? []);
    return this.tags().filter((tag) => !assignedIds.has(tag.id));
  }

  setTagToAdd(tagId: string): void {
    this.tagToAdd.set(tagId);
  }

  async addTagToImage(image: ImagePreset): Promise<void> {
    const tagId = this.tagToAdd();
    if (!tagId || image.tagIds?.includes(tagId) || this.isUpdatingImageTags()) {
      return;
    }

    if (await this.updateImageTags(image, [...(image.tagIds ?? []), tagId])) {
      this.tagToAdd.set('');
    }
  }

  async removeTagFromImage(image: ImagePreset, tagId: string): Promise<void> {
    if (this.isUpdatingImageTags()) return;
    await this.updateImageTags(
      image,
      (image.tagIds ?? []).filter((id) => id !== tagId),
    );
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
        throw new Error(
          this.i18n.t('console.gallery.imageLoadError', {
            status: response.status,
          }),
        );
      }
      const sourceBlob = await response.blob();
      if (!sourceBlob.type.startsWith('image/')) {
        throw new Error(this.i18n.t('console.gallery.unsupportedImage'));
      }
      const sourceFile = new File([sourceBlob], getGalleryImageName(image), {
        type: sourceBlob.type,
      });
      const result = await firstValueFrom(
        this.cropper
          .open({
            dialogTitle: this.i18n.t('console.gallery.cropTitle', {
              name: getGalleryImageName(image),
            }),
            translations: this.cropperTranslations(),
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
        title: this.i18n.t('console.gallery.removeConfirmationTitle'),
        subtitle: this.i18n.t('console.gallery.removeConfirmationSubtitle'),
        message: this.i18n.t('console.gallery.removeConfirmationMessage', {
          name: getGalleryImageName(image),
        }),
        confirmText: this.i18n.t('console.gallery.removeConfirmation'),
        cancelText: this.i18n.t('console.gallery.keepImage'),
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
        throw new Error(this.i18n.t('console.gallery.imageInUse'));
      }

      await this.store.removeItem(image.id);
      if (isStoredUpload && imagePath) {
        await this.imageStorage.remove(imagePath);
      }
      if (this.selectedImageId() === image.id) this.selectedImageId.set(null);
      this.notify.success(this.i18n.t('console.gallery.removed'));
    } catch (error) {
      this.notify.error(error);
    }
  }

  private cropperTranslations(): Partial<ImageCropperDialogTranslations> {
    const t = (key: string) => this.i18n.t(`console.imageEditor.${key}`);
    return {
      instructions: t('instructions'),
      editingActions: t('editingActions'),
      cropShape: t('cropShape'),
      rectangular: t('rectangular'),
      rounded: t('rounded'),
      aspectRatio: t('aspectRatio'),
      format: t('format'),
      undo: t('undo'),
      reset: t('reset'),
      flipHorizontal: t('flipHorizontal'),
      flipVertical: t('flipVertical'),
      shortcuts: t('shortcuts'),
      updatePreview: t('updatePreview'),
      clearImage: t('clearImage'),
      close: t('close'),
      workspace: t('workspace'),
      views: t('views'),
      edit: t('edit'),
      result: t('result'),
      editor: t('editor'),
      resultPreview: t('resultPreview'),
      emptyResult: t('emptyResult'),
      chooseImage: t('chooseImage'),
      dropHint: t('dropHint'),
      selectImage: t('selectImage'),
      cancel: this.i18n.t('console.common.cancel'),
      apply: t('apply'),
      free: t('free'),
      square: t('square'),
      portrait: t('portrait'),
      landscape: t('landscape'),
      widescreen: t('widescreen'),
      closeShortcuts: t('closeShortcuts'),
      shortcutsTitle: t('shortcutsTitle'),
      applyCropShortcut: t('applyCropShortcut'),
      updateResultShortcut: t('updateResultShortcut'),
      moveFrameShortcut: t('moveFrameShortcut'),
      panImageShortcut: t('panImageShortcut'),
      zoomImageShortcut: t('zoomImageShortcut'),
      rotateImageShortcut: t('rotateImageShortcut'),
      resetFrameShortcut: t('resetFrameShortcut'),
      cropFrameLabel: t('cropFrameLabel'),
      cropFrameInstructions: t('cropFrameInstructions'),
      loadingImage: t('loadingImage'),
      maximumFileSize: t('maximumFileSize'),
      resizeHandles: {
        topleft: t('resizeTopLeft'),
        top: t('resizeTop'),
        topright: t('resizeTopRight'),
        right: t('resizeRight'),
        bottomright: t('resizeBottomRight'),
        bottom: t('resizeBottom'),
        bottomleft: t('resizeBottomLeft'),
        left: t('resizeLeft'),
        move: t('resizeMove'),
        'move-image': t('resizeMoveImage'),
      },
    };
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
    void this.processUpload(taskId, task.file, task.tagIds);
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
        this.i18n.tPlural('console.gallery.uploadNonImage', rejectedCount),
      );
    }
    if (imageFiles.length === 0) return;

    const selectedTag = this.tagFilter();
    const tagIds = selectedTag.kind === 'tag' ? [selectedTag.id] : [];
    const tasks = imageFiles.map((file): UploadTask => ({
      id: crypto.randomUUID(),
      file,
      tagIds,
      status: 'queued',
      progress: 0,
    }));
    this.uploads.update((current) => [...current, ...tasks]);
    for (const task of tasks) {
      void this.processUpload(task.id, task.file, task.tagIds);
    }
  }

  private async processUpload(
    taskId: string,
    file: File,
    tagIds: readonly string[],
  ): Promise<void> {
    const controller = new AbortController();
    this.controllers.set(taskId, controller);
    let uploadedPath: string | null = null;
    this.updateUpload(taskId, { status: 'processing', progress: 1 });

    try {
      const input = await prepareImageUpload(
        file,
        controller.signal,
        (key) => this.i18n.t(`console.gallery.${key}`),
        (progress) =>
          this.updateUpload(taskId, {
            status: 'processing',
            progress,
          }),
      );
      this.updateUpload(taskId, { status: 'uploading', progress: 55 });
      const options: ImageUploadOptions = {
        signal: controller.signal,
        onProgress: (progress) =>
          this.updateForUploadProgress(taskId, progress),
      };
      const asset = await this.imageStorage.upload(input, options);
      uploadedPath = asset.imagePath;
      const image = await this.store.addItem({
        label: asset.fileName,
        imagePath: asset.imagePath,
        tagIds: [...tagIds],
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
              this.i18n.t('console.gallery.uploadCleanupError'),
            ),
          );
        }
      }
      if (controller.signal.aborted) {
        this.updateUpload(taskId, {
          status: 'cancelled',
          progress: 0,
          error: this.i18n.t('console.gallery.uploadCancelledError'),
        });
      } else {
        this.updateUpload(taskId, {
          status: 'failed',
          error: errorMessage(error, this.i18n),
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

  private async updateImageTags(
    image: ImagePreset,
    tagIds: readonly string[],
  ): Promise<boolean> {
    this.isUpdatingImageTags.set(true);
    try {
      await this.store.updateTags(image.id, { tagIds: [...tagIds] });
      this.notify.success(this.i18n.t('console.gallery.tagsUpdated'));
      return true;
    } catch (error) {
      this.notify.error(error);
      return false;
    } finally {
      this.isUpdatingImageTags.set(false);
    }
  }

  private async loadTags(
    userId: string,
    workspaceId: string,
    revision: number,
  ): Promise<void> {
    try {
      const tags = await this.imageTagRepo.list();
      if (
        this.tagLoadRevision === revision &&
        this.auth.currentUser()?.id === userId &&
        this.auth.activeWorkspaceId() === workspaceId
      ) {
        this.tags.set(tags);
      }
    } catch (error) {
      if (
        this.tagLoadRevision === revision &&
        this.auth.currentUser()?.id === userId &&
        this.auth.activeWorkspaceId() === workspaceId
      ) {
        this.notify.error(error);
      }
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
  translate: (key: string) => string,
  reportProgress: (progress: number) => void,
): Promise<ImageUploadInput> {
  if (!IMAGE_CONFIG.acceptedFormats.some((format) => format === file.type)) {
    throw new Error(translate('invalidImageType'));
  }
  if (file.size > IMAGE_CONFIG.maxSourceBytes) {
    throw new Error(translate('sourceTooLarge'));
  }
  if (signal.aborted) throw abortError(translate);
  reportProgress(8);

  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  try {
    if (signal.aborted) throw abortError(translate);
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
    if (!context) throw new Error(translate('processImageError'));
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error(translate('encodeImageError'))),
        IMAGE_CONFIG.output.format,
        IMAGE_CONFIG.output.quality,
      );
    });
    if (signal.aborted) throw abortError(translate);
    if (blob.type !== IMAGE_CONFIG.output.format) {
      throw new Error(translate('webpUnsupported'));
    }
    if (blob.size > IMAGE_CONFIG.maxUploadBytes) {
      throw new Error(translate('uploadTooLarge'));
    }
    reportProgress(45);

    const dataUrl = await readAsDataUrl(blob, signal, translate);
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

function readAsDataUrl(
  blob: Blob,
  signal: AbortSignal,
  translate: (key: string) => string,
): Promise<string> {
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
      else reject(new Error(translate('readImageError')));
    };
    const onError = (): void => {
      cleanup();
      reject(reader.error ?? new Error(translate('readImageError')));
    };
    const onReaderAbort = (): void => {
      cleanup();
      reject(abortError(translate));
    };

    if (signal.aborted) {
      reject(abortError(translate));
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

function abortError(translate: (key: string) => string): DOMException {
  return new DOMException(translate('cancelImageUploadError'), 'AbortError');
}

function errorMessage(error: unknown, i18n: LocalizationService): string {
  return error instanceof Error
    ? error.message
    : i18n.t('console.gallery.unexpectedUploadError');
}
