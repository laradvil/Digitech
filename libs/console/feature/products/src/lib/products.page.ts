import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import {
  MatChipSelectionChange,
  MatChipsModule,
} from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BreakpointService, RouteTransitionService } from '@lib/console-core';
import {
  ProductCategoriesStore as CategoryStore,
  ImagePresetsStore,
  ProductStore,
} from '@lib/console-data-access';
import { FilterPill, FilterPillOptions } from '@lib/console-ui-filter-pill';
import { SimpleSearch } from '@lib/console-ui-simple-search';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import { Product, ViewLayout } from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import type {
  ProductDetailDialog,
  ProductDetailDialogData,
  ProductDetailDialogResult,
} from './product-detail-dialog/product-detail-dialog';
import { ProductsGrid } from './products-grid/products-grid';
import { ProductsTable } from './products-table/products-table';

@Component({
  selector: 'pos-console-feature-products-page',
  templateUrl: './products.page.html',
  styleUrl: './products.page.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    NgTemplateOutlet,
    MatButtonModule,
    MatButtonToggleModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTooltipModule,
    MatChipsModule,

    FilterPill,
    SimpleTabs,
    SimpleSearch,
    ProductsGrid,
    ProductsTable,
  ],
})
export class ProductsPage {
  readonly bp = inject(BreakpointService);
  readonly store = inject(ProductStore);
  readonly transitions = inject(RouteTransitionService);
  readonly catStore = inject(CategoryStore);
  readonly imageStore = inject(ImagePresetsStore);
  readonly dialog = inject(MatDialog);
  readonly snackBar = inject(MatSnackBar);
  readonly viewLayout = signal<ViewLayout>('grid');

  readonly tabOptions: TabOptions = [
    { label: 'Grid', value: 'grid', icon: 'grid_view' },
    { label: 'Compact', value: 'compact', icon: 'table_rows' },
  ];

  readonly visibilityOptions: FilterPillOptions = [
    { label: 'All', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Hidden', value: 'hidden' },
  ];

  protected toggleLayout(): void {
    this.transitions.run(() =>
      this.viewLayout.update((x) => {
        return x === 'compact' ? 'grid' : 'compact';
      }),
    );
  }

  protected tint(color: string, percent: number): string {
    return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
  }

  categoryChanges(e: MatChipSelectionChange) {
    const selectedId = e.source.value;
    this.store.patchQuery((query) => {
      if (e.selected) {
        query.categoryIds = [...query.categoryIds, selectedId];
      } else {
        query.categoryIds = query.categoryIds.filter((id) => id !== selectedId);
      }
      return ObjectUtil.copy(query);
    });
  }

  protected async openProductForm(product?: Product): Promise<void> {
    const { ProductDetailDialog: Dialog } =
      await import('./product-detail-dialog/product-detail-dialog');
    const dialogTitle = product?.id ? 'Product Detail' : 'Add Product';
    this.dialog
      .open<
        ProductDetailDialog,
        ProductDetailDialogData,
        ProductDetailDialogResult
      >(Dialog, {
        width: '680px',
        maxWidth: '95vw',
        panelClass: 'pos-cyber-dialog',
        backdropClass: 'pos-dialog-backdrop-blur',
        disableClose: true,
        data: {
          product,
          dialogTitle,
        },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result?.updatedProduct || result?.deletedId) {
          this.store.reloadItems();
        }
      });
  }
}
