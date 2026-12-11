import { computed, inject, resource, Service, signal } from '@angular/core';
import {
  AddProduct,
  Id,
  PatchProduct,
  Product,
  ProductQuery,
  ProductStats,
} from '@lib/console-domain';

import { ProductRepo } from '../repos/product.repo';
import { ItemsStore } from './items.store';

@Service({ autoProvided: false })
export class ProductStore extends ItemsStore<Product, ProductQuery> {
  readonly #repo = inject(ProductRepo);

  constructor() {
    super({
      debounceTime: 200,
      loader: ({ params, abortSignal }) =>
        this.#repo.list(params, { signal: abortSignal }),
      query: signal({
        search: '',
        categoryIds: [],
        visibility: 'all',
        pageIndex: 0,
        pageSize: 5,
        sort: 'createdAt',
      }),
    });
  }

  readonly query = this._query.asReadonly();
  readonly resource = this._resource.asReadonly();
  readonly statsResource = resource<ProductStats, ProductQuery>({
    params: () => this._debouncedQuery.value(),
    loader: ({ params, abortSignal }) =>
      this.#repo.stats(params, { signal: abortSignal }),
    defaultValue: {
      total: 0,
      active: 0,
      hidden: 0,
    },
  });
  readonly stats = computed(this.statsResource.value);

  readonly hasActiveQuery = computed(() => {
    const query = this.query();
    return (
      query.search.trim() ||
      query.categoryIds.length > 0 ||
      query.visibility !== 'all'
    );
  });

  reloadStats(): void {
    this.statsResource.reload();
  }

  refreshWorkspaceData(): void {
    const queryChanged = this.resetQuery();
    this.clear();
    this.statsResource.value.set({ total: 0, active: 0, hidden: 0 });
    if (!queryChanged) {
      this.reload();
      this.statsResource.reload();
    }
  }

  clearWorkspaceData(): void {
    this.clear();
    this.statsResource.value.set({ total: 0, active: 0, hidden: 0 });
  }

  async addItem(item: AddProduct): Promise<Product> {
    const newItem = await this.#repo.create(item);
    this.reload();
    this.reloadStats();
    return newItem;
  }

  async patchItem(id: Id, changes: PatchProduct): Promise<Product> {
    const updated = await this.#repo.patch(id, changes);
    this.update(updated);
    this.reloadStats();
    return updated;
  }

  async removeItem(id: Id): Promise<Product> {
    const removed = await this.#repo.remove(id);
    this.reload();
    this.reloadStats();
    return removed;
  }

  async toggleItemVisibility(product: Product): Promise<Product> {
    const next = !product.isActive;
    const updated = await this.#repo.patchActive(product.id, next);
    this.reload();
    this.reloadStats();
    return updated;
  }

  toggleItemCategory(id: string): void {
    this.patchQuery((query) => {
      const ids = query.categoryIds;
      const categoryIds = ids.includes(id)
        ? ids.filter((x) => x !== id)
        : [...ids, id];
      return { ...query, categoryIds, pageIndex: 0 };
    });
  }
}
