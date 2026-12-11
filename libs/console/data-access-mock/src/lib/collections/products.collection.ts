import { parseOrThrowRepoError, RepoError } from '@lib/console-data-access';
import type {
  AddProduct,
  Id,
  PaginatedProduct,
  PatchProduct,
  Product,
  ProductQuery,
  ProductStats,
  User,
} from '@lib/console-domain';
import {
  AddProductSchema,
  ProductSchema,
  OrderableProductSearchSchema,
  PatchProductSchema,
  ProductQuerySchema,
} from '@lib/console-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockDataStoreContext } from './mock-data-store-context';
import { paginate } from './paginate';

export class MockProductsCollection {
  constructor(
    public items: Product[],
    private readonly ctx: MockDataStoreContext,
    private readonly getCategories: () => readonly {
      id: Id;
      workspaceId: string;
    }[] = () => [],
  ) {}

  listOrderable(search: string, actor: User | null = null): Product[] {
    const cashier = this.ctx.requireCashier(actor);
    const workspaceId = this.ctx.resolveActorWorkspaceId(cashier);
    const normalizedSearch = parseOrThrowRepoError(
      OrderableProductSearchSchema,
      search,
    ).toLowerCase();
    const products = this.items
      .filter(
        (product) =>
          product.workspaceId === workspaceId &&
          product.isActive &&
          (!normalizedSearch ||
            product.name.toLowerCase().includes(normalizedSearch) ||
            product.sku.toLowerCase().includes(normalizedSearch)),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
    return ObjectUtil.copy(products);
  }

  list(query: ProductQuery, actor: User | null = null): PaginatedProduct {
    const manager = this.ctx.requireManagement(actor);
    const q = parseOrThrowRepoError(ProductQuerySchema, query);
    const filtered = this.filterProducts(
      q,
      this.ctx.resolveActorWorkspaceId(manager),
    );
    const sorted = [...filtered].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    return paginate(sorted, q.pageIndex, q.pageSize);
  }

  stats(query: ProductQuery, actor: User | null = null): ProductStats {
    const manager = this.ctx.requireManagement(actor);
    const q = parseOrThrowRepoError(ProductQuerySchema, query);
    const filtered = this.filterProducts(
      q,
      this.ctx.resolveActorWorkspaceId(manager),
    );
    const total = filtered.length;
    const active = filtered.filter((x) => x.isActive).length;
    return {
      total,
      active,
      hidden: total - active,
    };
  }

  create(input: AddProduct, actor: User | null = null): Product {
    const manager = this.ctx.requireManagement(actor);
    const validated = parseOrThrowRepoError(AddProductSchema, input);
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    this.requireCategories(validated.categoryIds, workspaceId);
    const now = this.ctx.now();
    const stored = this.withoutMockPreview(validated);
    const created: Product = {
      ...stored,
      id: this.ctx.nextId('p'),
      workspaceId,
      createdAt: now,
      updatedAt: now,
    };
    this.items = [created, ...this.items];
    this.ctx.persist();
    return ObjectUtil.copy(created);
  }

  update(input: Product, actor: User | null = null): Product {
    const manager = this.ctx.requireManagement(actor);
    const validated = parseOrThrowRepoError(ProductSchema, input);
    const found = this.ctx.must(this.items, validated.id, 'Product');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
    if (validated.workspaceId !== found.workspaceId) {
      throw new RepoError('FORBIDDEN', 'Product workspace cannot be changed.');
    }
    this.requireCategories(validated.categoryIds, found.workspaceId);
    const stored = this.withoutMockPreview(validated);
    const updated: Product = {
      ...found,
      ...stored,
      updatedAt: this.ctx.now(),
    };
    this.items = this.items.map((item) =>
      item.id === validated.id ? updated : item,
    );
    this.ctx.persist();
    return ObjectUtil.copy(updated);
  }

  patch(id: Id, input: PatchProduct, actor: User | null = null): Product {
    const manager = this.ctx.requireManagement(actor);
    const validated = parseOrThrowRepoError(PatchProductSchema, input);
    const found = this.ctx.must(this.items, id, 'Product');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
    this.requireCategories(
      validated.categoryIds ?? found.categoryIds,
      found.workspaceId,
    );
    const stored = this.withoutMockPreview({
      ...found,
      ...validated,
    });
    const updated: Product = {
      ...stored,
      updatedAt: this.ctx.now(),
    };
    this.items = this.items.map((item) => (item.id === id ? updated : item));
    this.ctx.persist();
    return ObjectUtil.copy(updated);
  }

  remove(id: Id, actor: User | null = null): Product {
    const manager = this.ctx.requireManagement(actor);
    const deleted = this.ctx.must(this.items, id, 'Product');
    this.ctx.requireWorkspaceMatch(manager, deleted.workspaceId);
    this.items = this.items.filter((p) => p.id !== id);
    this.ctx.persist();
    return ObjectUtil.copy(deleted);
  }

  hasAssignedCategory(categoryId: Id, workspaceId: string): boolean {
    return this.items.some(
      (p) =>
        p.workspaceId === workspaceId && p.categoryIds.includes(categoryId),
    );
  }

  private filterProducts(q: ProductQuery, workspaceId: string): Product[] {
    return this.items.filter((item) => {
      if (item.workspaceId !== workspaceId) return false;
      if (q.search) {
        const matchesName = item.name.toLowerCase().includes(q.search);
        const matchesSku = item.sku.toLowerCase().includes(q.search);
        if (!matchesName && !matchesSku) return false;
      }
      if (
        q.categoryIds.length > 0 &&
        !q.categoryIds.some((id) => item.categoryIds.includes(id))
      ) {
        return false;
      }
      if (q.visibility === 'active' && !item.isActive) return false;
      if (q.visibility === 'hidden' && item.isActive) return false;
      return true;
    });
  }

  private withoutMockPreview<
    T extends { readonly imagePath: string; readonly imageUrl?: string },
  >(product: T): T {
    return product.imagePath.startsWith('mock/images/')
      ? { ...product, imageUrl: '' }
      : product;
  }

  private requireCategories(
    categoryIds: readonly Id[],
    workspaceId: string,
  ): void {
    const categories = this.getCategories();
    if (
      categoryIds.some(
        (categoryId) =>
          !categories.some(
            (category) =>
              category.id === categoryId &&
              category.workspaceId === workspaceId,
          ),
      )
    ) {
      throw new RepoError(
        'FORBIDDEN',
        'Products may only reference categories in the same workspace.',
      );
    }
  }
}
