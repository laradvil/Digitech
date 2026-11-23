import { ResourceRef, Signal } from '@angular/core';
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
  /** Return `undefined` from the reactive source when idle (no active query). */
  abstract pageResource(
    query: Signal<ProductQuery | undefined>,
    refreshTick: Signal<number>,
  ): ResourceRef<PaginatedProduct | undefined>;

  abstract statsResource(
    refreshTick: Signal<number>,
  ): ResourceRef<ProductStats>;

  abstract create(product: AddProduct): Promise<Product>;
  abstract update(id: Id, product: PatchProduct): Promise<Product>;
  abstract patchActive(id: Id, isActive: boolean): Promise<Product>;
  abstract delete(id: Id): Promise<Product>;
}
