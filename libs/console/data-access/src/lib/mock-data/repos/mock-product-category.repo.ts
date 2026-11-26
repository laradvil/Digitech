import { Injectable } from '@angular/core';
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
import { ObjectUtil } from '@lib/shared-utils';

import { ProductCategoryRepo } from '../../repos/product-category.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockProductCategoryRepo
  extends MockBase
  implements ProductCategoryRepo
{
  list(query: ProductCategoryQuery): Promise<Paginated<ProductCategory>> {
    return this.respondInPromise(() => {
      console.log('request `list(query)` to DB', query);
      return this.db.getProductCategories(query, this.actor);
    });
  }

  byId(id: Id): Promise<ProductCategory> {
    return this.respondInPromise(() => {
      return this.db.getProductCategory(id);
    });
  }

  create(input: AddProductCategory): Promise<ProductCategory> {
    return this.respondInPromise(() => {
      return this.db.addProductCategory(input, this.actor);
    });
  }

  update(input: ProductCategory): Promise<ProductCategory> {
    return this.respondInPromise(() => {
      const { id, ...changes } = input;
      return this.db.updateProductCategory(id, changes, this.actor);
    });
  }

  patch(id: Id, changes: PatchProductCategory): Promise<ProductCategory> {
    return this.respondInPromise(() => {
      return this.db.updateProductCategory(id, changes, this.actor);
    });
  }

  remove(id: Id): Promise<ProductCategory> {
    return this.respondInPromise(() => {
      return this.db.removeProductCategory(id, this.actor);
    });
  }

  getIconPresets(): Promise<PosIcon[]> {
    return this.respondInPromise(() => ObjectUtil.copy(this.db.posIcons));
  }

  addIconPreset(input: PosIcon): Promise<PosIcon> {
    return this.respondInPromise(() => {
      return this.db.addProductCategoryIcon(input, this.actor);
    });
  }

  removeIconPreset(input: string): Promise<PosIcon> {
    return this.respondInPromise(() => {
      return this.db.removeProductCategoryIcon(input, this.actor);
    });
  }

  getImagePresets(): Promise<ImagePreset[]> {
    return this.respondInPromise(() => this.db.images);
  }

  addImagePreset(input: ImagePreset): Promise<ImagePreset> {
    return this.respondInPromise(() => {
      return this.db.addProductCategoryImage(input, this.actor);
    });
  }

  removeImagePreset(input: string): Promise<ImagePreset> {
    return this.respondInPromise(() => {
      return this.db.removeProductCategoryImage(input, this.actor);
    });
  }

  getColorPresets(): Promise<ColorPreset[]> {
    return this.respondInPromise(() => this.db.colors);
  }

  addColorPreset(input: ColorPreset): Promise<ColorPreset> {
    return this.respondInPromise(() => {
      return this.db.addProductCategoryColor(input, this.actor);
    });
  }

  removeColorPreset(input: string): Promise<ColorPreset> {
    return this.respondInPromise(() => {
      return this.db.removeProductCategoryColor(input, this.actor);
    });
  }
}
