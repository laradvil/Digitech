import { Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  AddProductCategory,
  Id,
  Paginated,
  PatchProductCategory,
  ProductCategory,
  ProductCategoryQuery,
} from '@lib/shared-domain';

import { ProductCategoryRepo } from '../../repos/product-category.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockProductCategoryRepo
  extends MockBase
  implements ProductCategoryRepo
{
  list(
    query: ProductCategoryQuery,
    opts?: RepoRequestOptions,
  ): Promise<Paginated<ProductCategory>> {
    return this.respondInPromise(
      () => this.db.getProductCategories(query, this.actor),
      opts?.signal,
    );
  }

  byId(id: Id, opts?: RepoRequestOptions): Promise<ProductCategory> {
    return this.respondInPromise(
      () => this.db.getProductCategory(id),
      opts?.signal,
    );
  }

  create(input: AddProductCategory): Promise<ProductCategory> {
    return this.respondInPromise(() =>
      this.db.addProductCategory(input, this.actor),
    );
  }

  update(input: ProductCategory): Promise<ProductCategory> {
    return this.respondInPromise(() => {
      const { id, ...changes } = input;
      return this.db.updateProductCategory(id, changes, this.actor);
    });
  }

  patch(id: Id, changes: PatchProductCategory): Promise<ProductCategory> {
    return this.respondInPromise(() =>
      this.db.updateProductCategory(id, changes, this.actor),
    );
  }

  remove(id: Id): Promise<ProductCategory> {
    return this.respondInPromise(() =>
      this.db.removeProductCategory(id, this.actor),
    );
  }
}
