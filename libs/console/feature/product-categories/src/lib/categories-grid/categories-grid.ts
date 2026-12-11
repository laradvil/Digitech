import { Component, inject, input, model, output } from '@angular/core';
import { MatCard } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService } from '@lib/console-core';
import { ProductCategory } from '@lib/console-domain';
import {
  PosCascadeItemDirective,
  PosInteractiveCardDirective,
  StatusBadge,
} from '@lib/shared-ui-common';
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
  protected readonly i18n = inject(LocalizationService);
  readonly categories = input.required<ProductCategory[]>();
  readonly selectedId = model<string>();
  readonly editMode = model(false);
  readonly categorySelected = output<ProductCategory>();

  hexToRgba(hex: string, alpha: number): string {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
