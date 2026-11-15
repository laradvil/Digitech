import { Injectable } from "@angular/core";
import { Id, ProductCategory, ProductCategoryInput } from "@lib/shared-domain";
import { ObjectUtil } from "@lib/shared-utils";
import { Observable } from "rxjs";

import { ProductCategoryRepo } from "../../repos/product-category.repo";
import { MockBase } from "../mock-base";

@Injectable()
export class MockProductCategoryRepo extends MockBase implements ProductCategoryRepo {
  getProductCategory(categoryId: Id): Observable<ProductCategory> {
    return this.respond(() => ObjectUtil.copy(this.db.getProductCategory(categoryId)));
  }

  addProductCategory(input: ProductCategoryInput): Observable<ProductCategory> {
    return this.respond(() => {
      const result = this.db.addProductCategory(input, this.actor);
      return ObjectUtil.copy(result);
    });
  }

  updateProductCategory(categoryId: Id, patch: ProductCategoryInput): Observable<ProductCategory> {
    return this.respond(() => {
      const result = this.db.updateProductCategory(categoryId, patch, this.actor);
      return ObjectUtil.copy(result);
    });
  }

  removeProductCategory(categoryId: Id): Observable<ProductCategory> {
    return this.respond(() => {
      const result = this.db.removeProductCategory(categoryId, this.actor);
      return ObjectUtil.copy(result);
    });
  }

  getProductCategories() {
    return this.respond(() => ObjectUtil.copy(this.db.productCategories));
  }
}
