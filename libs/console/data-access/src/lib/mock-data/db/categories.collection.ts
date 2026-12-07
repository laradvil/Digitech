import { parseOrThrow, RepositoryError } from '@lib/shared-data-access';
import type {
  AddProductCategory,
  Id,
  Paginated,
  PatchProductCategory,
  ProductCategory,
  ProductCategoryQuery,
  User,
} from '@lib/shared-domain';
import {
  AddProductCategorySchema,
  PatchProductCategorySchema,
  ProductCategoryQuerySchema,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockStoreContext } from './mock-store-context';
import { paginate } from './paginate';

export class MockCategoriesCollection {
  constructor(
    public items: ProductCategory[],
    private readonly ctx: MockStoreContext,
  ) {}

  listOrderable(
    assignedCategoryIds: readonly Id[],
    actor: User | null = null,
  ): ProductCategory[] {
    this.ctx.requireCashier(actor);
    const assigned = new Set(assignedCategoryIds);
    return ObjectUtil.copy(
      this.items
        .filter((category) => category.active && assigned.has(category.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  list(
    query: ProductCategoryQuery,
    actor: User | null = null,
  ): Paginated<ProductCategory> {
    this.ctx.requireManagement(actor);
    const q = parseOrThrow(ProductCategoryQuerySchema, query);
    const filtered = this.items.filter((item) => {
      if (q.visibility === 'active' && !item.active) return false;
      const hasImage = Boolean(item.imagePath || item.imageUrl);
      if (q.visibility === 'with-image' && !hasImage) return false;
      if (q.visibility === 'no-image' && hasImage) return false;
      if (q.search) {
        const matchesName = item.name.toLowerCase().includes(q.search);
        const matchesCode = item.code.toLowerCase().includes(q.search);
        return matchesName || matchesCode;
      }
      return true;
    });
    const sorted = [...filtered].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    return paginate(sorted, q.pageIndex, q.pageSize);
  }

  byId(id: Id): ProductCategory {
    return ObjectUtil.copy(this.ctx.must(this.items, id, 'ProductCategory'));
  }

  create(raw: AddProductCategory, actor: User | null): ProductCategory {
    const manager = this.ctx.requireManagement(actor);
    const input = parseOrThrow(AddProductCategorySchema, raw);
    const exists = this.items.some(
      (x) => x.name.toLowerCase() === input.name.toLowerCase(),
    );
    if (exists) {
      throw new RepositoryError('CONFLICT', 'This name already exists!');
    }
    const now = this.ctx.now();
    const stored = this.withoutMockPreview(input);
    const created: ProductCategory = {
      ...stored,
      id: this.ctx.nextId('cat'),
      workspaceId: this.ctx.resolveActorWorkspaceId(manager),
      createdAt: now,
      updatedAt: now,
    };
    this.items = [created, ...this.items];
    this.ctx.persist();
    return ObjectUtil.copy(created);
  }

  update(
    id: Id,
    raw: PatchProductCategory,
    actor: User | null,
  ): ProductCategory {
    const manager = this.ctx.requireManagement(actor);
    const patch = parseOrThrow(PatchProductCategorySchema, raw);
    const found = this.ctx.must(this.items, id, 'ProductCategory');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
    const stored = this.withoutMockPreview({ ...found, ...patch });
    const updated: ProductCategory = {
      ...stored,
      updatedAt: this.ctx.now(),
    };
    this.items = this.items.map((item) => (item.id === id ? updated : item));
    this.ctx.persist();
    return ObjectUtil.copy(updated);
  }

  remove(
    id: Id,
    actor: User | null,
    hasAssignedProducts: (categoryId: Id) => boolean,
  ): ProductCategory {
    this.ctx.requireManagement(actor);
    if (hasAssignedProducts(id)) {
      throw new RepositoryError(
        'CONFLICT',
        'This category has products assigned to it',
        ['Remove or change all products assigned to this category and retry!'],
      );
    }
    const found = this.ctx.must(this.items, id, 'ProductCategory');
    this.items = this.items.filter((x) => x.id !== id);
    this.ctx.persist();
    return ObjectUtil.copy(found);
  }

  private withoutMockPreview<
    T extends { readonly imagePath: string; readonly imageUrl?: string },
  >(category: T): T {
    return category.imagePath.startsWith('mock/images/')
      ? { ...category, imageUrl: '' }
      : category;
  }
}
