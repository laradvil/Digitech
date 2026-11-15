import type { Id, ProductCategory, ProductCategoryInput } from "@lib/shared-domain";
import { Observable } from "rxjs";

/** Reference data. Small and rarely changing: cache it in a store at app start. */
export abstract class ProductCategoryRepo {
  abstract getProductCategories(): Observable<ProductCategory[]>;
  abstract getProductCategory(categoryId: Id): Observable<ProductCategory>;
  abstract addProductCategory(input: ProductCategoryInput): Observable<ProductCategory>;
  abstract updateProductCategory(
    categoryId: Id,
    patch: ProductCategoryInput,
  ): Observable<ProductCategory>;
  abstract removeProductCategory(categoryId: Id): Observable<ProductCategory>;
}
