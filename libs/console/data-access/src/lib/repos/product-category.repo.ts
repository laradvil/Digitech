import type {
  AddProductCategory,
  ColorPreset,
  Id,
  ImagePreset,
  Paginated,
  PatchProductCategory,
  PosIcon,
  ProductCategory,
  ProductCategoryQuery,
} from '@lib/shared-domain';

export abstract class ProductCategoryRepo {
  abstract list(
    query: ProductCategoryQuery,
  ): Promise<Paginated<ProductCategory>>;
  abstract byId(id: Id): Promise<ProductCategory>;
  abstract create(input: AddProductCategory): Promise<ProductCategory>;
  abstract update(input: ProductCategory): Promise<ProductCategory>;
  abstract patch(id: Id, input: PatchProductCategory): Promise<ProductCategory>;
  abstract remove(id: Id): Promise<ProductCategory>;

  abstract getIconPresets(): Promise<PosIcon[]>;
  abstract addIconPreset(input: PosIcon): Promise<PosIcon>;
  abstract removeIconPreset(input: PosIcon): Promise<PosIcon>;
  abstract getImagePresets(): Promise<ImagePreset[]>;
  abstract addImagePreset(input: ImagePreset): Promise<ImagePreset>;
  abstract removeImagePreset(input: string): Promise<ImagePreset>;
  abstract getColorPresets(): Promise<ColorPreset[]>;
  abstract addColorPreset(input: ColorPreset): Promise<ColorPreset>;
  abstract removeColorPreset(input: string): Promise<ColorPreset>;
}
