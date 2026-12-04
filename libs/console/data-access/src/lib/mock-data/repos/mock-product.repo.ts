import { Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  AddProduct,
  Id,
  PaginatedProduct,
  PatchProduct,
  Product,
  ProductQuery,
  ProductStats,
} from '@lib/shared-domain';

import { ProductRepo } from '../../repos/product.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockProductRepo extends MockBase implements ProductRepo {
  list(
    query: ProductQuery,
    opts?: RepoRequestOptions,
  ): Promise<PaginatedProduct> {
    return this.respondInPromise(
      () => this.db.getProducts(query, this.actor),
      opts?.signal,
    );
  }

  stats(query: ProductQuery, opts?: RepoRequestOptions): Promise<ProductStats> {
    return this.respondInPromise(
      () => this.db.getStats(query, this.actor),
      opts?.signal,
    );
  }

  create(input: AddProduct): Promise<Product> {
    return this.respondInPromise(() =>
      this.db.createProduct(input, this.actor),
    );
  }

  update(input: Product): Promise<Product> {
    return this.respondInPromise(() =>
      this.db.updateProduct(input, this.actor),
    );
  }

  patch(id: Id, changes: PatchProduct): Promise<Product> {
    return this.respondInPromise(() =>
      this.db.patchProduct(id, changes, this.actor),
    );
  }

  remove(id: Id): Promise<Product> {
    return this.respondInPromise(() =>
      this.db.deleteProduct(id, this.actor),
    );
  }

  patchActive(id: Id, isActive: boolean): Promise<Product> {
    return this.respondInPromise(() =>
      this.db.patchProduct(id, { isActive }, this.actor),
    );
  }
}
