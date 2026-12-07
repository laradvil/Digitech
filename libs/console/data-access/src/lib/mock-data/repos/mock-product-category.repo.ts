import { inject, Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  AddProductCategory,
  Id,
  Paginated,
  PatchProductCategory,
  ProductCategory,
  ProductCategoryQuery,
} from '@lib/shared-domain';

import { ImageStorageRepo } from '../../repos/image-storage.repo';
import { ProductCategoryRepo } from '../../repos/product-category.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockProductCategoryRepo
  extends MockBase
  implements ProductCategoryRepo
{
  private readonly imageStorage = inject(ImageStorageRepo);

  listOrderable(opts?: RepoRequestOptions): Promise<ProductCategory[]> {
    return this.respondInPromise(
      () => this.db.listOrderableProductCategories(this.actor),
      opts?.signal,
    );
  }

  list(
    query: ProductCategoryQuery,
    opts?: RepoRequestOptions,
  ): Promise<Paginated<ProductCategory>> {
    return this.respondInPromise(
      () => this.db.getProductCategories(query, this.actor),
      opts?.signal,
    ).then(async (page) => ({
      ...page,
      items: await Promise.all(
        page.items.map((category) => this.withPreview(category)),
      ),
    }));
  }

  byId(id: Id, opts?: RepoRequestOptions): Promise<ProductCategory> {
    return this.respondInPromise(
      () => this.db.getProductCategory(id, this.actor),
      opts?.signal,
    ).then((category) => this.withPreview(category));
  }

  create(input: AddProductCategory): Promise<ProductCategory> {
    const stored = this.withoutMockPreview(input);
    return this.respondInPromise(() =>
      this.db.addProductCategory(stored, this.actor),
    ).then((category) => this.withPreview(category));
  }

  update(input: ProductCategory): Promise<ProductCategory> {
    const stored = this.withoutMockPreview(input);
    return this.respondInPromise(() => {
      const { id, ...changes } = stored;
      return this.db.updateProductCategory(id, changes, this.actor);
    }).then((category) => this.withPreview(category));
  }

  patch(id: Id, changes: PatchProductCategory): Promise<ProductCategory> {
    const stored = this.withoutMockPreview(changes);
    return this.respondInPromise(() =>
      this.db.updateProductCategory(id, stored, this.actor),
    ).then((category) => this.withPreview(category));
  }

  remove(id: Id): Promise<ProductCategory> {
    return this.respondInPromise(() =>
      this.db.removeProductCategory(id, this.actor),
    );
  }

  private async withPreview(
    category: ProductCategory,
  ): Promise<ProductCategory> {
    if (!category.imagePath) return category;
    return {
      ...category,
      imageUrl: await this.imageStorage.resolve(category.imagePath),
    };
  }

  private withoutMockPreview<
    T extends { readonly imagePath?: string; readonly imageUrl?: string },
  >(category: T): T {
    return category.imagePath?.startsWith('mock/images/')
      ? { ...category, imageUrl: '' }
      : category;
  }
}
