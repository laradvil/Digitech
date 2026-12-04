import { DatePipe } from '@angular/common';
import { Component, inject, output } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatRippleModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LocalizationService, PosCurrencyPipe } from '@lib/console-core';
import { ProductCategoriesStore, ProductStore } from '@lib/console-data-access';
import { Product } from '@lib/shared-domain';
import {
  PosCascadeItemDirective,
  PosInteractiveCardDirective,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui';

@Component({
  selector: 'pos-console-feature-products-grid',
  templateUrl: './products-grid.html',
  styleUrl: './products-grid.css',
  imports: [
    DatePipe,
    MatCardModule,
    MatIconModule,
    MatRippleModule,
    MatTooltipModule,
    PosCascadeItemDirective,
    PosCurrencyPipe,
    PosInteractiveCardDirective,
    PosToneDirective,
    StatusBadge,
  ],
})
export class ProductsGrid {
  readonly store = inject(ProductStore);
  readonly catStore = inject(ProductCategoriesStore);
  protected readonly i18n = inject(LocalizationService);
  readonly open = output<Product>();

  protected tint(color: string, percent: number): string {
    return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
  }
}
