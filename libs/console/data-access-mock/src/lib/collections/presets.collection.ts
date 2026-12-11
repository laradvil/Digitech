import { parseOrThrowRepoError, RepoError } from '@lib/console-data-access';
import type {
  ColorPreset,
  Id,
  ImageTag,
  ImagePreset,
  ImagePresetInput,
  ImagePresetTagsInput,
  PaginatedImagePresets,
  PosIcon,
  Query,
  User,
  WorkspacePosIcon,
} from '@lib/console-domain';
import {
  ColorPresetSchema,
  IdSchema,
  ImagePresetInputSchema,
  ImagePresetSchema,
  ImagePresetTagsInputSchema,
  PosIconSchema,
  QuerySchema,
} from '@lib/console-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockDataStoreContext } from './mock-data-store-context';
import { paginate } from './paginate';

export class MockPresetsCollection {
  constructor(
    public images: ImagePreset[],
    public colors: ColorPreset[],
    public posIcons: WorkspacePosIcon[],
    private readonly ctx: MockDataStoreContext,
  ) {}

  listImages(query: Query, actor: User | null = null): PaginatedImagePresets {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    const q = parseOrThrowRepoError(QuerySchema, query);
    const filtered = this.images.filter(
      (item) =>
        item.workspaceId === workspaceId &&
        (q.search
          ? (item.label?.toLowerCase().includes(q.search) ?? false)
          : true),
    );
    const sorted = [...filtered].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    return paginate(sorted, q.pageIndex, q.pageSize);
  }

  addImage(
    input: ImagePresetInput,
    actor: User | null,
    tags: readonly ImageTag[],
  ): ImagePreset {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    const validated = parseOrThrowRepoError(ImagePresetInputSchema, input);
    this.requireKnownTags(validated.tagIds ?? [], tags, workspaceId);
    const normalizedUrl = validated.url?.trim() ?? '';
    const exists = this.images.some(
      (x) =>
        x.workspaceId === workspaceId &&
        ((validated.imagePath && x.imagePath === validated.imagePath) ||
          (!validated.imagePath && (x.url?.trim() ?? '') === normalizedUrl)),
    );
    if (exists) {
      throw new RepoError('CONFLICT', 'This image is already available');
    }
    const created: ImagePreset = {
      ...validated,
      ...(validated.imagePath?.startsWith('mock/images/') ? { url: '' } : {}),
      id: this.ctx.nextId('img'),
      workspaceId,
      createdAt: this.ctx.now(),
    };
    this.images = [created, ...this.images];
    this.ctx.persist();
    return ObjectUtil.copy(created);
  }

  updateImageTags(
    id: Id,
    input: ImagePresetTagsInput,
    actor: User | null,
    tags: readonly ImageTag[],
  ): ImagePreset {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    const validatedId = parseOrThrowRepoError(IdSchema, id);
    const validatedInput = parseOrThrowRepoError(
      ImagePresetTagsInputSchema,
      input,
    );
    this.requireKnownTags(validatedInput.tagIds, tags, workspaceId);
    const current = this.ctx.must(this.images, validatedId, 'ImagePreset');
    this.ctx.requireWorkspaceMatch(manager, current.workspaceId);
    const updated = ImagePresetSchema.parse({
      ...current,
      tagIds: validatedInput.tagIds,
    });
    this.images = this.images.map((image) =>
      image.id === validatedId ? updated : image,
    );
    this.ctx.persist();
    return ObjectUtil.copy(updated);
  }

  removeImage(id: Id, actor: User | null): ImagePreset {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const found = this.ctx.must(this.images, id, 'ImagePreset');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
    this.images = this.images.filter((x) => x.id !== id);
    this.ctx.persist();
    return ObjectUtil.copy(found);
  }

  private requireKnownTags(
    tagIds: readonly Id[],
    tags: readonly ImageTag[],
    workspaceId: string,
  ): void {
    if (
      tagIds.some(
        (tagId) =>
          !tags.some(
            (tag) => tag.id === tagId && tag.workspaceId === workspaceId,
          ),
      )
    ) {
      throw new RepoError(
        'NOT_FOUND',
        'One or more selected image tags no longer exist.',
      );
    }
  }

  getIcons(actor: User | null): PosIcon[] {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    return ObjectUtil.copy(
      this.posIcons
        .filter((entry) => entry.workspaceId === workspaceId)
        .map((entry) => entry.icon),
    );
  }

  hasIcon(icon: PosIcon, workspaceId: string): boolean {
    return this.posIcons.some(
      (entry) => entry.workspaceId === workspaceId && entry.icon === icon,
    );
  }

  addIcon(input: PosIcon, actor: User | null): PosIcon {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    const validated = parseOrThrowRepoError(PosIconSchema, input);
    const trimmed = validated.trim();
    const exists = this.posIcons.some(
      (entry) =>
        entry.workspaceId === workspaceId && entry.icon.trim() === trimmed,
    );
    if (exists) {
      throw new RepoError('CONFLICT', 'This icon is already available');
    }
    this.posIcons = [
      ...this.posIcons,
      { id: this.ctx.nextId('icon'), workspaceId, icon: validated },
    ];
    this.ctx.persist();
    return validated;
  }

  removeIcon(iconName: PosIcon, actor: User | null): PosIcon {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    const normalized = iconName.trim().toLowerCase();
    const found = this.posIcons.find(
      (entry) =>
        entry.workspaceId === workspaceId &&
        entry.icon.trim().toLowerCase() === normalized,
    );
    if (!found) {
      throw new RepoError('NOT_FOUND', "This icon doesn't exist!");
    }
    this.posIcons = this.posIcons.filter(
      (entry) =>
        !(
          entry.workspaceId === workspaceId &&
          entry.icon.trim().toLowerCase() === normalized
        ),
    );
    this.ctx.persist();
    return found.icon;
  }

  getColors(): ColorPreset[] {
    return ObjectUtil.copy(this.colors);
  }

  addColor(input: ColorPreset, actor: User | null): ColorPreset {
    this.ctx.requireManagement(actor, 'images:manage');
    const validated = parseOrThrowRepoError(ColorPresetSchema, input);
    const exists = this.colors.some(
      (x) => x.hex.trim().toLowerCase() === validated.hex.trim().toLowerCase(),
    );
    if (exists) {
      throw new RepoError('CONFLICT', 'This color is already available');
    }
    this.colors = [...this.colors, validated];
    this.ctx.persist();
    return ObjectUtil.copy(validated);
  }

  removeColor(hex: string, actor: User | null): ColorPreset {
    this.ctx.requireManagement(actor, 'images:manage');
    const normalized = hex.trim().toLowerCase();
    const found = this.colors.find(
      (x) => x.hex.trim().toLowerCase() === normalized,
    );
    if (!found) {
      throw new RepoError('NOT_FOUND', "This color doesn't exist!");
    }
    this.colors = this.colors.filter(
      (x) => x.hex.trim().toLowerCase() !== normalized,
    );
    this.ctx.persist();
    return ObjectUtil.copy(found);
  }
}
