import { parseOrThrowRepoError, RepoError } from '@lib/console-data-access';
import type {
  AddProductCategory,
  Id,
  Paginated,
  PatchProductCategory,
  ProductCategory,
  ProductCategoryQuery,
  User,
} from '@lib/console-domain';
import {
  AddProductCategorySchema,
  PatchProductCategorySchema,
  ProductCategoryQuerySchema,
} from '@lib/console-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockDataStoreContext } from './mock-data-store-context';
import { paginate } from './paginate';

export class MockProductCategoriesCollection {
  constructor(
    public items: ProductCategory[],
    private readonly ctx: MockDataStoreContext,
    private readonly hasIcon: (
      icon: ProductCategory['icon'],
      workspaceId: string,
    ) => boolean = () => true,
  ) {}

  listOrderable(
    assignedCategoryIds: readonly Id[],
    actor: User | null = null,
  ): ProductCategory[] {
    const cashier = this.ctx.requireCashier(actor);
    const workspaceId = this.ctx.resolveActorWorkspaceId(cashier);
    const assigned = new Set(assignedCategoryIds);
    return ObjectUtil.copy(
      this.items
        .filter(
          (category) =>
            category.workspaceId === workspaceId &&
            category.active &&
            assigned.has(category.id),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  list(
    query: ProductCategoryQuery,
    actor: User | null = null,
  ): Paginated<ProductCategory> {
    const manager = this.ctx.requireManagement(actor);
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    const q = parseOrThrowRepoError(ProductCategoryQuerySchema, query);
    const filtered = this.items.filter((item) => {
      if (item.workspaceId !== workspaceId) return false;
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

  byId(id: Id, actor: User | null): ProductCategory {
    const manager = this.ctx.requireManagement(actor);
    const found = this.ctx.must(this.items, id, 'ProductCategory');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
    return ObjectUtil.copy(found);
  }

  create(raw: AddProductCategory, actor: User | null): ProductCategory {
    const manager = this.ctx.requireManagement(actor);
    const input = parseOrThrowRepoError(AddProductCategorySchema, raw);
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    if (!this.hasIcon(input.icon, workspaceId)) {
      throw new RepoError(
        'FORBIDDEN',
        'Categories may only use icons available in the active workspace.',
      );
    }
    const exists = this.items.some(
      (x) =>
        x.workspaceId === workspaceId &&
        x.name.toLowerCase() === input.name.toLowerCase(),
    );
    if (exists) {
      throw new RepoError('CONFLICT', 'This name already exists!');
    }
    const now = this.ctx.now();
    const stored = this.withoutMockPreview(input);
    const created: ProductCategory = {
      ...stored,
      id: this.ctx.nextId('cat'),
      workspaceId,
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
    const patch = parseOrThrowRepoError(PatchProductCategorySchema, raw);
    const found = this.ctx.must(this.items, id, 'ProductCategory');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
    if (patch.icon && !this.hasIcon(patch.icon, found.workspaceId)) {
      throw new RepoError(
        'FORBIDDEN',
        'Categories may only use icons available in the active workspace.',
      );
    }
    if (
      patch.name &&
      this.items.some(
        (category) =>
          category.id !== id &&
          category.workspaceId === found.workspaceId &&
          category.name.toLowerCase() === patch.name?.toLowerCase(),
      )
    ) {
      throw new RepoError('CONFLICT', 'This name already exists!');
    }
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
    hasAssignedProducts: (categoryId: Id, workspaceId: string) => boolean,
  ): ProductCategory {
    const manager = this.ctx.requireManagement(actor);
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    const found = this.ctx.must(this.items, id, 'ProductCategory');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
    if (hasAssignedProducts(id, workspaceId)) {
      throw new RepoError(
        'CONFLICT',
        'This category has products assigned to it',
        ['Remove or change all products assigned to this category and retry!'],
      );
    }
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
