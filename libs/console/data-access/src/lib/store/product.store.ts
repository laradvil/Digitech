import { computed, inject, resource, Service, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Product, ProductQuery, ProductStats } from '@lib/shared-domain';

import { ProductRepo } from '../repos/product.repo';
import { ItemsStore } from './product.state';

@Service()
export class ProductStore extends ItemsStore<Product, ProductQuery> {
  readonly #repo = inject(ProductRepo);
  readonly #snackBar = inject(MatSnackBar);

  readonly query = this._query.asReadonly();

  constructor() {
    super({
      _query: signal({
        search: '',
        categoryIds: [],
        visibility: 'all',
        pageIndex: 0,
        pageSize: 5,
        sort: 'createdAt',
      }),
      _loader: async (opts) => {
        return await this.#repo.list(opts.params);
      },
    });
  }

  readonly statsResource = resource<ProductStats, undefined>({
    defaultValue: {
      total: 0,
      active: 0,
      hidden: 0,
    },
    loader: async () => {
      return await this.#repo.stats();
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

  async toggleItemVisibility(
    product: Product,
    callback?: (item: Product) => void,
  ) {
    const next = !product.isActive;
    const updated = await this.#repo.patchActive(product.id, next);
    this.resource.reload();
    this.statsResource.reload();
    if (callback) return callback(updated);
    const msg = `${product.sku} marked as ${next ? 'ACTIVE' : 'HIDDEN'}`;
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
