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

export abstract class ProductRepo {
  abstract list(
    query: ProductQuery,
    opts?: RepoRequestOptions,
  ): Promise<PaginatedProduct>;
  abstract listOrderableProducts(
    search: OrderableProductSearch,
    opts?: RepoRequestOptions,
  ): Promise<Product[]>;
  abstract stats(
    query: ProductQuery,
    opts?: RepoRequestOptions,
  ): Promise<ProductStats>;
  abstract create(input: AddProduct): Promise<Product>;
  abstract patch(id: Id, input: PatchProduct): Promise<Product>;
  abstract update(input: Product): Promise<Product>;
  abstract patchActive(id: Id, isActive: boolean): Promise<Product>;
  abstract remove(id: Id): Promise<Product>;
}
