import { Injectable } from '@angular/core';
import {
  Id,
  ProductCategory,
  AddProductCategory,
  PatchProductCategory,
  ImagePreset,
  PosIcon,
  ColorPreset,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';
import { Observable } from 'rxjs';

import { ProductCategoryRepo } from '../../repos/product-category.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockProductCategoryRepo
  extends MockBase
  implements ProductCategoryRepo
{
  getProductCategory(categoryId: Id): Observable<ProductCategory> {
    return this.respond(() =>
      ObjectUtil.copy(this.db.getProductCategory(categoryId)),
    );
  }

  addProductCategory(input: AddProductCategory): Observable<ProductCategory> {
    return this.respond(() => {
      const result = this.db.addProductCategory(input, this.actor);
      return ObjectUtil.copy(result);
    });
  }

  updateProductCategory(
    categoryId: Id,
    patch: PatchProductCategory,
  ): Observable<ProductCategory> {
    return this.respond(() => {
      const result = this.db.updateProductCategory(
        categoryId,
        patch,
        this.actor,
      );
      return ObjectUtil.copy(result);
    });
  }

  removeProductCategory(categoryId: Id): Observable<ProductCategory> {
    return this.respond(() => {
      const result = this.db.removeProductCategory(categoryId, this.actor);
      return ObjectUtil.copy(result);
    });
  }

  getProductCategories(): Observable<ProductCategory[]> {
    return this.respond(() => ObjectUtil.copy(this.db.productCategories));
  }

  getIconPresets(): Observable<PosIcon[]> {
    return this.respond(() => ObjectUtil.copy(this.db.posIcons));
  }

  addIconPreset(input: PosIcon): Observable<PosIcon> {
    return this.respond(() => {
      return ObjectUtil.copy(this.db.addProductCategoryIcon(input, this.actor));
    });
  }

  removeIconPreset(input: string): Observable<PosIcon> {
    return this.respond(() => {
      const resp = this.db.removeProductCategoryIcon(input, this.actor);
      return ObjectUtil.copy(resp);
    });
  }

  getImagePresets(): Observable<ImagePreset[]> {
    return this.respond(() => ObjectUtil.copy(this.db.images));
  }

  addImagePreset(input: ImagePreset): Observable<ImagePreset> {
    return this.respond(() => {
      return ObjectUtil.copy(
        this.db.addProductCategoryImage(input, this.actor),
      );
    });
  }

  removeImagePreset(input: string): Observable<ImagePreset> {
    return this.respond(() => {
      const resp = this.db.removeProductCategoryImage(input, this.actor);
      return ObjectUtil.copy(resp);
    });
  }

  getColorPresets(): Observable<ColorPreset[]> {
    return this.respond(() => ObjectUtil.copy(this.db.colors));
  }

  addColorPreset(input: ColorPreset): Observable<ColorPreset> {
    return this.respond(() => {
      return ObjectUtil.copy(
        this.db.addProductCategoryColor(input, this.actor),
      );
    });
  }

  removeColorPreset(input: string): Observable<ColorPreset> {
    return this.respond(() => {
      const resp = this.db.removeProductCategoryColor(input, this.actor);
      return ObjectUtil.copy(resp);
    });
  }
}
