import { Component, input, model, ViewEncapsulation } from '@angular/core';
import { MatCard } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { ProductCategory } from '@lib/shared-domain';
import { StringUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-console-feature-product-categories-grid',
  styleUrl: './categories-grid.css',
  templateUrl: './categories-grid.html',
  encapsulation: ViewEncapsulation.None,
  imports: [MatCard, MatIcon],
})
export class CategoriesGrid {
  readonly categories = input.required<ProductCategory[]>();
  readonly selectedId = model<string>();
  readonly editMode = model(false);

  hexToRgba(hex: string, alpha: number) {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
