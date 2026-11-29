import { Injectable } from '@angular/core';
import {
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
  list(query: ProductQuery): Promise<PaginatedProduct> {
    return this.respondInPromise(() => {
      console.log('request `list(query)` to DB', query);
      return this.db.getProducts(query, this.actor);
    });
  }

  stats(query: ProductQuery): Promise<ProductStats> {
    return this.respondInPromise(() => {
      return this.db.getStats(query, this.actor);
    });
  }

  create(input: AddProduct): Promise<Product> {
    return this.respondInPromise(() => {
      return this.db.createProduct(input, this.actor);
    });
  }

  update(input: Product): Promise<Product> {
    return this.respondInPromise(() => {
      return this.db.updateProduct(input, this.actor);
    });
  }

  patch(id: Id, changes: PatchProduct): Promise<Product> {
    return this.respondInPromise(() => {
      return this.db.patchProduct(id, changes, this.actor);
    });
  }

  remove(id: Id): Promise<Product> {
    return this.respondInPromise(() => {
      return this.db.deleteProduct(id, this.actor);
    });
  }

  patchActive(id: Id, isActive: boolean): Promise<Product> {
    return this.respondInPromise(() => {
      return this.db.patchProduct(id, { isActive }, this.actor);
    });
  }
}
