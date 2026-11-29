import { DatePipe } from '@angular/common';
import { Component, inject, output, ViewEncapsulation } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatRippleModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { PosCurrencyPipe } from '@lib/console-core';
import { ProductCategoriesStore, ProductStore } from '@lib/console-data-access';
import { Product } from '@lib/shared-domain';
import { StringUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-console-feature-products-grid',
  templateUrl: 'products-grid.html',
  styleUrl: 'products-grid.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    MatButtonModule,
    MatCardModule,
    MatTooltipModule,
    MatIconModule,
    MatRippleModule,
    PosCurrencyPipe,
    DatePipe,
  ],
})
export class ProductsGrid {
  readonly store = inject(ProductStore);
  readonly catStore = inject(ProductCategoriesStore);
  readonly open = output<Product>();

  protected tint(color: string, percent: number): string {
    return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
  }

  hexToRgba(hex: string, alpha: number) {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
