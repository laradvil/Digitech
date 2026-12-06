import { RepositoryError, parseOrThrow } from '@lib/shared-data-access';
import type { ImageFolder, ImageFolderInput, User } from '@lib/shared-domain';
import {
  ImageFolderInputSchema,
  ImageFolderSchema,
  IdSchema,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockStoreContext } from './mock-store-context';

export class MockImageFoldersCollection {
  constructor(
    public items: ImageFolder[],
    private readonly ctx: MockStoreContext,
  ) {}

  list(actor: User | null): ImageFolder[] {
    this.ctx.requireManagement(actor);
    return ObjectUtil.copy(
      [...this.items].sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  get(id: string, actor: User | null): ImageFolder {
    this.ctx.requireManagement(actor);
    const folderId = parseOrThrow(IdSchema, id);
    return ObjectUtil.copy(this.ctx.must(this.items, folderId, 'ImageFolder'));
  }

  create(input: ImageFolderInput, actor: User | null): ImageFolder {
    this.ctx.requireManagement(actor);
    const validated = parseOrThrow(ImageFolderInputSchema, input);
    const normalizedName = validated.name.toLowerCase();
    if (
      this.items.some((folder) => folder.name.toLowerCase() === normalizedName)
    ) {
      throw new RepositoryError(
        'CONFLICT',
        `A folder named "${validated.name}" already exists.`,
      );
    }

    const created = ImageFolderSchema.parse({
      ...validated,
      id: this.ctx.nextId('image-folder'),
      createdAt: this.ctx.now(),
    });
    this.items = [...this.items, created];
    this.ctx.persist();
    return ObjectUtil.copy(created);
  }
}
