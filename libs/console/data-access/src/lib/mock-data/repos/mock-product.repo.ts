import { inject, Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  AddProduct,
  Id,
  OrderableProductSearch,
  PaginatedProduct,
  PatchProduct,
  Product,
  ProductQuery,
  ProductStats,
} from '@lib/shared-domain';

import { ImageStorageRepo } from '../../repos/image-storage.repo';
import { ProductRepo } from '../../repos/product.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockProductRepo extends MockBase implements ProductRepo {
  private readonly imageStorage = inject(ImageStorageRepo);

  list(
    query: ProductQuery,
    opts?: RepoRequestOptions,
  ): Promise<PaginatedProduct> {
    return this.respondInPromise(
      () => this.db.getProducts(query, this.actor),
      opts?.signal,
    ).then(async (page) => ({
      ...page,
      items: await Promise.all(
        page.items.map((product) => this.withPreview(product)),
      ),
    }));
  }

  stats(query: ProductQuery, opts?: RepoRequestOptions): Promise<ProductStats> {
    return this.respondInPromise(
      () => this.db.getStats(query, this.actor),
      opts?.signal,
    );
  }

  listOrderableProducts(
    search: OrderableProductSearch,
    opts?: RepoRequestOptions,
  ): Promise<Product[]> {
    return this.respondInPromise(
      () => this.db.listOrderableProducts(search, this.actor),
      opts?.signal,
    ).then((products) =>
      Promise.all(products.map((product) => this.withPreview(product))),
    );
  }

  create(input: AddProduct): Promise<Product> {
    const stored = this.withoutMockPreview(input);
    return this.respondInPromise(() =>
      this.db.createProduct(stored, this.actor),
    ).then((product) => this.withPreview(product));
  }

  update(input: Product): Promise<Product> {
    const stored = this.withoutMockPreview(input);
    return this.respondInPromise(() =>
      this.db.updateProduct(stored, this.actor),
    ).then((product) => this.withPreview(product));
  }

  patch(id: Id, changes: PatchProduct): Promise<Product> {
    const stored = this.withoutMockPreview(changes);
    return this.respondInPromise(() =>
      this.db.patchProduct(id, stored, this.actor),
    ).then((product) => this.withPreview(product));
  }

  remove(id: Id): Promise<Product> {
    return this.respondInPromise(() => this.db.deleteProduct(id, this.actor));
  }

  patchActive(id: Id, isActive: boolean): Promise<Product> {
    return this.respondInPromise(() =>
      this.db.patchProduct(id, { isActive }, this.actor),
    ).then((product) => this.withPreview(product));
  }

  private async withPreview(product: Product): Promise<Product> {
    if (!product.imagePath) return product;
    return {
      ...product,
      imageUrl: await this.imageStorage.resolve(product.imagePath),
    };
  }

  private withoutMockPreview<
    T extends { readonly imagePath?: string; readonly imageUrl?: string },
  >(product: T): T {
    return product.imagePath?.startsWith('mock/images/')
      ? { ...product, imageUrl: '' }
      : product;
  }
}
