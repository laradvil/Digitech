import { Component, inject, input, model, output } from '@angular/core';
import { MatRipple } from '@angular/material/core';
import { MatIcon } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { LocalizationService } from '@lib/console-core';
import { ProductCategory } from '@lib/console-domain';
import { PosCyberSurfaceDirective, StatusBadge } from '@lib/shared-ui-common';
import { StringUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-console-feature-product-categories-table',
  styleUrl: './categories-table.css',
  templateUrl: './categories-table.html',
  imports: [
    MatIcon,
    MatRipple,
    MatTableModule,
    PosCyberSurfaceDirective,
    StatusBadge,
  ],
})
export class CategoriesTable {
  protected readonly i18n = inject(LocalizationService);
  readonly categories = input.required<ProductCategory[]>();
  readonly selectedId = model<string>();
  readonly editMode = model(false);
  readonly categorySelected = output<ProductCategory>();

  readonly displayedColumns = ['category', 'code', 'visual', 'skus', 'status'];

  hexToRgba(hex: string, alpha: number): string {
    return StringUtil.hexToRgba(hex, alpha);
  }
}
