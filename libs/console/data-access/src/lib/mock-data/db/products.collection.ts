import { parseOrThrow } from '@lib/shared-data-access';
import {
  AddProduct,
  AddProductSchema,
  Id,
  OrderableProductSearchSchema,
  PaginatedProduct,
  PatchProduct,
  PatchProductSchema,
  Product,
  ProductQuery,
  ProductQuerySchema,
  ProductSchema,
  ProductStats,
  User,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockStoreContext } from './mock-store-context';
import { paginate } from './paginate';

export class MockProductsCollection {
  constructor(
    public items: Product[],
    private readonly ctx: MockStoreContext,
  ) {}

  listOrderable(search: string, actor: User | null = null): Product[] {
    this.ctx.requireCashier(actor);
    const normalizedSearch = parseOrThrow(
      OrderableProductSearchSchema,
      search,
    ).toLowerCase();
    const products = this.items
      .filter(
        (product) =>
          product.isActive &&
          (!normalizedSearch ||
            product.name.toLowerCase().includes(normalizedSearch) ||
            product.sku.toLowerCase().includes(normalizedSearch)),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
    return ObjectUtil.copy(products);
  }

  list(query: ProductQuery, actor: User | null = null): PaginatedProduct {
    this.ctx.requireManagement(actor);
    const q = parseOrThrow(ProductQuerySchema, query);
    const filtered = this.filterProducts(q);
    const sorted = [...filtered].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    return paginate(sorted, q.pageIndex, q.pageSize);
  }

  stats(query: ProductQuery, actor: User | null = null): ProductStats {
    this.ctx.requireManagement(actor);
    const q = parseOrThrow(ProductQuerySchema, query);
    const filtered = this.filterProducts(q);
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
    const validated = parseOrThrow(AddProductSchema, input);
    const now = this.ctx.now();
    const stored = this.withoutMockPreview(validated);
    const created: Product = {
      ...stored,
      id: this.ctx.nextId('p'),
      workspaceId: this.ctx.resolveActorWorkspaceId(manager),
      createdAt: now,
      updatedAt: now,
    };
    this.items = [created, ...this.items];
    this.ctx.persist();
    return ObjectUtil.copy(created);
  }

  update(input: Product, actor: User | null = null): Product {
    const manager = this.ctx.requireManagement(actor);
    const validated = parseOrThrow(ProductSchema, input);
    const found = this.ctx.must(this.items, validated.id, 'Product');
    this.ctx.requireWorkspaceMatch(manager, found.workspaceId);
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
    this.ctx.requireManagement(actor);
    const validated = parseOrThrow(PatchProductSchema, input);
    const found = this.ctx.must(this.items, id, 'Product');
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
    this.ctx.requireManagement(actor);
    const deleted = this.ctx.must(this.items, id, 'Product');
    this.items = this.items.filter((p) => p.id !== id);
    this.ctx.persist();
    return ObjectUtil.copy(deleted);
  }

  hasAssignedCategory(categoryId: Id): boolean {
    return this.items.some((p) => p.categoryIds.includes(categoryId));
  }

  private filterProducts(q: ProductQuery): Product[] {
    return this.items.filter((item) => {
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
}
