import { RepositoryError, parseOrThrow } from '@lib/shared-data-access';
import type {
  Id,
  ImageTag,
  ImageTagColorInput,
  ImageTagInput,
  User,
} from '@lib/shared-domain';
import {
  ImageTagColorInputSchema,
  ImageTagInputSchema,
  ImageTagSchema,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockStoreContext } from './mock-store-context';

export class MockImageTagsCollection {
  constructor(
    public items: ImageTag[],
    private readonly ctx: MockStoreContext,
  ) {}

  list(actor: User | null): ImageTag[] {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    return ObjectUtil.copy(
      this.items.filter((tag) => tag.workspaceId === workspaceId).sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  create(input: ImageTagInput, actor: User | null): ImageTag {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    const validated = parseOrThrow(ImageTagInputSchema, input);
    const normalizedName = validated.name.toLowerCase();
    if (this.items.some((tag) => tag.workspaceId === workspaceId && tag.name.toLowerCase() === normalizedName)) {
      throw new RepositoryError(
        'CONFLICT',
        `A tag named "${validated.name}" already exists.`,
      );
    }

    const created = ImageTagSchema.parse({
      ...validated,
      id: this.ctx.nextId('image-tag'),
      workspaceId,
      createdAt: this.ctx.now(),
    });
    this.items = [...this.items, created];
    this.ctx.persist();
    return ObjectUtil.copy(created);
  }

  updateColor(id: Id, input: ImageTagColorInput, actor: User | null): ImageTag {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const validated = parseOrThrow(ImageTagColorInputSchema, input);
    const found = this.ctx.must(this.items, id, 'ImageTag');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
    const updated = { ...found, color: validated.color };
    this.items = this.items.map((tag) => (tag.id === id ? updated : tag));
    this.ctx.persist();
    return ObjectUtil.copy(updated);
  }
}
