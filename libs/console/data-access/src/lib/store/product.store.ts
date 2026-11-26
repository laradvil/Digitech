import { debounced, effect, inject, Service, signal } from '@angular/core';
import { Id, Product, ProductQuery, ProductStats } from '@lib/shared-domain';

import { ProductRepo } from '../repos/product.repo';
import { ItemsStore } from './product.state';

const RELOAD_DEBOUNCE_MS = 100;

const INITIAL_STATS: ProductStats = {
  total: 0,
  active: 0,
  hidden: 0,
};

@Service()
export class ProductStore extends ItemsStore<Product> {
  readonly #repo = inject(ProductRepo);

  readonly #stats = signal<ProductStats>(INITIAL_STATS);
  readonly stats = this.#stats.asReadonly();
  readonly #error = signal<unknown>(null);
  readonly error = this.#error.asReadonly();
  readonly #query = signal<ProductQuery | undefined>(undefined);
  readonly query = debounced(this.#query.asReadonly(), RELOAD_DEBOUNCE_MS);

  async setProductActive(id: Id, isActive: boolean) {
    await this.#repo.patchActive(id, isActive);
    this.patch(id, { isActive });
    this.#stats.update((stats) => {
      if (isActive) {
        stats.active = stats.active + 1;
        if (stats.hidden > 0) stats.hidden = stats.hidden - 1;
      } else {
        stats.hidden = stats.hidden + 1;
        if (stats.active > 0) stats.active = stats.active - 1;
      }
      return stats;
    });
  }

  async removeProduct(id: Id) {
    await this.#repo.remove(id);
    this.remove(id);
  }

  async patchProduct(id: Id, input: Product) {
    const patchedProduct = await this.#repo.patch(id, input);
    this.patch(id, patchedProduct);
  }

  async updateProduct(input: Product) {
    const updatedProduct = await this.#repo.update(input);
    this.update(updatedProduct);
  }

  async createProduct(input: Product) {
    const newProduct = await this.#repo.create(input);
    this.create(newProduct);
  }

  async getStats() {
    const resp = await this.#repo.stats();
    this.#stats.set(resp);
  }

  async setQuery(input: ProductQuery) {
    this.#query.set(input);
  }

  async reloadList() {
    if (this.query.hasValue()) {
      console.log('RELOADING...');
      this.#query.set({ ...this.query.value() });
    }
  }

  async destroyQuery() {
    this.#query.set(undefined);
  }

  private async getProducts(query: ProductQuery) {
    try {
      const { items } = await this.#repo.list(query);
      console.log('Products » ', items);
      this.setAll(items);
    } catch (e) {
      this.#error.set(e);
    }
  }

  constructor() {
    super();
    effect(async (onCleanup) => {
      if (!this.query.hasValue()) return;
      await this.getProducts(this.query.value());
      await this.getStats();
      onCleanup(() => this.destroyQuery());
    });
  }
}
