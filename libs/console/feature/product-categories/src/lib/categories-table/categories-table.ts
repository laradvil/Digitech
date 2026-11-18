import { Component, input, model, ViewEncapsulation } from '@angular/core';
import { MatRipple } from '@angular/material/core';
import { MatIcon } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { ProductCategory } from '@lib/shared-domain';
import { StringUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-console-feature-product-categories-table',
  styleUrl: './categories-table.css',
  templateUrl: './categories-table.html',
  encapsulation: ViewEncapsulation.None,
  imports: [MatIcon, MatRipple, MatTableModule],
})
export class CategoriesTable {
  readonly categories = input.required<ProductCategory[]>();
  readonly selectedId = model<string>();
  readonly editMode = model(false);

  // readonly displayedColumns = ["category", "code", "visual", "routing", "skus", "status"];
  readonly displayedColumns = ['category', 'code', 'visual', 'skus', 'status'];

  hexToRgba(hex: string, alpha: number) {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
