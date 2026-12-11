import type {
  AddProductCategory,
  Id,
  Paginated,
  PatchProductCategory,
  ProductCategory,
  ProductCategoryQuery,
} from '@lib/console-domain';

import type { RepoRequestOptions } from '../models/repo-options';

export abstract class ProductCategoryRepo {
  abstract listOrderable(opts?: RepoRequestOptions): Promise<ProductCategory[]>;
  abstract list(
    query: ProductCategoryQuery,
    opts?: RepoRequestOptions,
  ): Promise<Paginated<ProductCategory>>;
  abstract byId(id: Id, opts?: RepoRequestOptions): Promise<ProductCategory>;
  abstract create(input: AddProductCategory): Promise<ProductCategory>;
  abstract update(input: ProductCategory): Promise<ProductCategory>;
  abstract patch(id: Id, input: PatchProductCategory): Promise<ProductCategory>;
  abstract remove(id: Id): Promise<ProductCategory>;
}
