import { computed, inject, resource, Service, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  AddProduct,
  Id,
  PatchProduct,
  Product,
  ProductQuery,
  ProductStats,
} from '@lib/shared-domain';

import { ProductRepo } from '../repos/product.repo';
import { ItemsStore } from './items.store';

@Service()
export class ProductStore extends ItemsStore<Product, ProductQuery> {
  readonly #repo = inject(ProductRepo);
  readonly #snackBar = inject(MatSnackBar);

  constructor() {
    super({
      debounceTime: 200,
      loader: async (opts) => await this.#repo.list(opts.params),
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
    params: this.query,
    loader: async (x) => await this.#repo.stats(x.params),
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

  reloadItems(): void {
    this._resource.reload();
  }

  reloadStats(): void {
    this.statsResource.reload();
  }

  async addItem(item: AddProduct) {
    const newItem = await this.#repo.create(item);
    this.create(newItem);
    return newItem;
  }

  async patchItem(id: Id, changes: PatchProduct) {
    const updated = await this.#repo.patch(id, changes);
    this.update(updated);
    return updated;
  }

  async removeItem(id: Id) {
    const removed = await this.#repo.remove(id);
    this.remove(removed.id);
    return removed;
  }

  async toggleItemVisibility(
    product: Product,
    callback?: (item: Product) => void,
  ) {
    const next = !product.isActive;
    const updated = await this.#repo.patchActive(product.id, next);
    this.reloadItems();
    this.reloadStats();
    if (callback) return callback(updated);
    const msg = `${product.name} marked as ${next ? 'ACTIVE' : 'HIDDEN'}`;
    this.#snackBar.open(msg, 'OK', { duration: 2000 });
  }

  toggleItemCategory(id: string) {
    this.patchQuery((query) => {
      const ids = query.categoryIds;
      const categoryIds = ids.includes(id)
        ? ids.filter((x) => x !== id)
        : [...ids, id];
      return { ...query, categoryIds };
    });
  }
}
