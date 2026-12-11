import { DatePipe } from '@angular/common';
import { Component, inject, output } from '@angular/core';
import { MatRipple } from '@angular/material/core';
import { MatIcon } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { LocalizationService, PosCurrencyPipe } from '@lib/console-core';
import { ProductCategoriesStore, ProductStore } from '@lib/console-data-access';
import { Product } from '@lib/console-domain';
import { PosCyberSurfaceDirective, StatusBadge } from '@lib/shared-ui-common';
import { StringUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-console-feature-products-table',
  styleUrl: './products-table.css',
  templateUrl: './products-table.html',
  imports: [
    DatePipe,
    MatIcon,
    MatRipple,
    MatTableModule,
    PosCurrencyPipe,
    PosCyberSurfaceDirective,
    StatusBadge,
  ],
})
export class ProductsTable {
  readonly store = inject(ProductStore);
  readonly catStore = inject(ProductCategoriesStore);
  protected readonly i18n = inject(LocalizationService);
  readonly open = output<Product>();

  readonly displayedColumns = [
    'index',
    'name',
    'price',
    'description',
    'sku',
    'status',
    'createdAt',
  ];

  hexToRgba(hex: string, alpha: number): string {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
