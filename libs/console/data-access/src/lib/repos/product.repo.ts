import {
    AddProduct,
    Id,
    PaginatedProduct,
    PatchProduct,
    Product,
    ProductQuery,
    ProductStats,
} from '@lib/shared-domain';

export abstract class ProductRepo {
  abstract list(
    query: ProductQuery,
    signal?: AbortSignal,
  ): Promise<PaginatedProduct>;
  abstract stats(signal?: AbortSignal): Promise<ProductStats>;
  abstract create(input: AddProduct): Promise<Product>;
  abstract patch(id: Id, input: PatchProduct): Promise<Product>;
  abstract update(input: Product): Promise<Product>;
  abstract patchActive(id: Id, isActive: boolean): Promise<Product>;
  abstract remove(id: Id): Promise<Product>;
}
