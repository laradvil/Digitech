import { Component, input, model, output } from '@angular/core';
import { MatCard } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { ProductCategory } from '@lib/shared-domain';
import {
  PosCascadeItemDirective,
  PosInteractiveCardDirective,
  StatusBadge,
} from '@lib/shared-ui';
import { StringUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-console-feature-product-categories-grid',
  styleUrl: './categories-grid.css',
  templateUrl: './categories-grid.html',
  imports: [
    MatCard,
    MatIcon,
    PosCascadeItemDirective,
    PosInteractiveCardDirective,
    StatusBadge,
  ],
})
export class CategoriesGrid {
  readonly categories = input.required<ProductCategory[]>();
  readonly selectedId = model<string>();
  readonly editMode = model(false);
  readonly categorySelected = output<ProductCategory>();

  hexToRgba(hex: string, alpha: number): string {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
