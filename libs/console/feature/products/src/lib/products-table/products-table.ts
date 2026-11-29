import { DatePipe } from '@angular/common';
import { Component, inject, output, ViewEncapsulation } from '@angular/core';
import { MatRipple } from '@angular/material/core';
import { MatIcon } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { PosCurrencyPipe } from '@lib/console-core';
import { ProductCategoriesStore, ProductStore } from '@lib/console-data-access';
import { Product } from '@lib/shared-domain';
import { StringUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-console-feature-products-table',
  styleUrl: './products-table.css',
  templateUrl: './products-table.html',
  encapsulation: ViewEncapsulation.None,
  imports: [DatePipe, MatIcon, MatRipple, MatTableModule, PosCurrencyPipe],
})
export class ProductsTable {
  readonly store = inject(ProductStore);
  readonly catStore = inject(ProductCategoriesStore);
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

  hexToRgba(hex: string, alpha: number) {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
