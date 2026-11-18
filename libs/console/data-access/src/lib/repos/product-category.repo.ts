import type {
  AddProductCategory,
  ColorPreset,
  Id,
  ImagePreset,
  PatchProductCategory,
  PosIcon,
  ProductCategory,
} from '@lib/shared-domain';
import { Observable } from 'rxjs';

/** gotta cache this in a store at app start. */
export abstract class ProductCategoryRepo {
  abstract getProductCategories(): Observable<ProductCategory[]>;
  abstract getProductCategory(categoryId: Id): Observable<ProductCategory>;
  abstract addProductCategory(
    input: AddProductCategory,
  ): Observable<ProductCategory>;
  abstract updateProductCategory(
    categoryId: Id,
    patch: PatchProductCategory,
  ): Observable<ProductCategory>;
  abstract removeProductCategory(categoryId: Id): Observable<ProductCategory>;

  abstract getIconPresets(): Observable<PosIcon[]>;
  abstract addIconPreset(input: PosIcon): Observable<PosIcon>;
  abstract removeIconPreset(input: PosIcon): Observable<PosIcon>;
  abstract getImagePresets(): Observable<ImagePreset[]>;
  abstract addImagePreset(input: ImagePreset): Observable<ImagePreset>;
  abstract removeImagePreset(input: string): Observable<ImagePreset>;
  abstract getColorPresets(): Observable<ColorPreset[]>;
  abstract addColorPreset(input: ColorPreset): Observable<ColorPreset>;
  abstract removeColorPreset(input: string): Observable<ColorPreset>;
}
