import {
  Component,
  computed,
  inject,
  model,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
} from '@lib/console-core';
import { ImagePresetsStore, ImageTagRepo } from '@lib/console-data-access';
import { DEFAULT_IMAGE_TAG_COLOR, ImageTag } from '@lib/console-domain';
import { PosCyberSurfaceDirective } from '@lib/shared-ui-common';

import {
  GalleryTagSelection,
  isUploadedGalleryImage,
} from '../image-gallery.helpers';

@Component({
  selector: 'pos-console-feature-image-gallery-sidebar',
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  imports: [
    MatTooltipModule,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PosCyberSurfaceDirective,
  ],
})
export class ImageGallerySidebar {
  protected readonly i18n = inject(LocalizationService);
  protected readonly breakpoint = inject(BreakpointService);
  protected readonly imageTagRepo = inject(ImageTagRepo);
  protected readonly imageStore = inject(ImagePresetsStore);
  private readonly notify = inject(NotificationService);

  readonly collapsed = signal(false);
  readonly tags = model<ImageTag[]>([]);
  readonly tagFilter = model<GalleryTagSelection>({ kind: 'all' });
  readonly isCollapsed = computed(
    () => this.collapsed() && this.breakpoint.md(),
  );

  protected readonly tagFormOpen = signal(false);
  protected readonly newTagName = signal('');
  protected readonly newTagColor = signal(DEFAULT_IMAGE_TAG_COLOR);
  protected readonly tagError = signal<string | null>(null);
  protected readonly isCreatingTag = signal(false);
  protected readonly isUpdatingTagColor = signal(false);

  protected readonly totalImages = computed(() => {
    const images = this.imageStore.items();
    return images.filter((image) => Boolean(image.url?.trim())).length;
  });

  protected readonly uploadCount = computed(() => {
    const images = this.imageStore.items().filter((image) => {
      return Boolean(image.url?.trim()) && isUploadedGalleryImage(image);
    });
    return images.length;
  });

  protected readonly libraryCount = computed(() => {
    return this.imageStore.items().filter((image) => {
      return Boolean(image.url?.trim()) && !isUploadedGalleryImage(image);
    }).length;
  });

  protected readonly untaggedImageCount = computed(() => {
    return this.imageStore.items().filter((image) => {
      return Boolean(image.url?.trim()) && !image.tagIds?.length;
    }).length;
  });

  protected readonly tagCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const image of this.imageStore.items()) {
      if (!image.url?.trim()) continue;
      for (const tagId of image.tagIds ?? []) {
        counts.set(tagId, (counts.get(tagId) ?? 0) + 1);
      }
    }
    return counts;
  });

  protected isTagFilterSelected(id: string): boolean {
    const selected = this.tagFilter();
    return selected.kind === 'tag' && selected.id === id;
  }

  protected tagCount(id: string): number {
    return this.tagCounts().get(id) ?? 0;
  }

  protected onSelectTagFilter(selection: GalleryTagSelection) {
    this.closeTagForm();
    this.tagFilter.set(selection);
  }

  protected openTagForm(): void {
    this.collapsed.set(false);
    this.newTagName.set('');
    this.newTagColor.set(DEFAULT_IMAGE_TAG_COLOR);
    this.tagError.set(null);
    this.tagFormOpen.set(true);
  }

  protected closeTagForm(): void {
    this.tagFormOpen.set(false);
    this.tagError.set(null);
  }

  protected setNewTagName(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.newTagName.set(target.value);
      this.tagError.set(null);
    }
  }

  protected setNewTagColor(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.newTagColor.set(target.value);
    }
  }

  protected async createTag(event: Event): Promise<void> {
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

  protected async updateTagColor(tag: ImageTag, event: Event): Promise<void> {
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
}
