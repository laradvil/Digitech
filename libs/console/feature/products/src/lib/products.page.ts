import {
  Component,
  computed,
  inject,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MatChipSelectionChange,
  MatChipsModule,
} from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  BreakpointService,
  LocalizationService,
  RouteTransitionService,
} from '@lib/console-core';
import {
  ProductCategoriesStore as CategoryStore,
  ImagePresetsStore,
  ProductStore,
} from '@lib/console-data-access';
import type {
  ProductDetailDialogData,
  ProductDetailDialogResult,
} from '@lib/console-domain';
import { FilterPill, FilterPillOptions } from '@lib/console-ui-filter-pill';
import { SimpleSearch } from '@lib/console-ui-simple-search';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import { Product, ViewLayout } from '@lib/shared-domain';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
} from '@lib/shared-ui-common';
import { ObjectUtil } from '@lib/shared-utils';

import type { ProductDetailDialog } from './product-detail-dialog/product-detail-dialog';
import { ProductsGrid } from './products-grid/products-grid';
import { ProductsTable } from './products-table/products-table';

@Component({
  selector: 'pos-console-feature-products-page',
  templateUrl: './products.page.html',
  styleUrl: './products.page.css',
  imports: [
    EmptyState,
    FilterPill,
    LoadingState,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTooltipModule,
    PageHeader,
    PosCyberSurfaceDirective,
    ProductsGrid,
    ProductsTable,
    SimpleSearch,
    SimpleTabs,
  ],
})
export class ProductsPage {
  readonly bp = inject(BreakpointService);
  readonly i18n = inject(LocalizationService);
  readonly store = inject(ProductStore);
  private readonly viewContainerRef = inject(ViewContainerRef);
  readonly transitions = inject(RouteTransitionService);
  readonly catStore = inject(CategoryStore);
  readonly imageStore = inject(ImagePresetsStore);
  readonly dialog = inject(MatDialog);
  readonly viewLayout = signal<ViewLayout>('grid');

  readonly tabOptions = computed<TabOptions<ViewLayout>>(() => [
    {
      label: this.i18n.t('console.common.grid'),
      value: 'grid',
      icon: 'grid_view',
    },
    {
      label: this.i18n.t('console.common.compact'),
      value: 'compact',
      icon: 'table_rows',
    },
  ]);

  readonly visibilityOptions = computed<FilterPillOptions>(() => [
    { label: this.i18n.t('console.products.all'), value: 'all' },
    { label: this.i18n.t('console.common.active'), value: 'active' },
    { label: this.i18n.t('console.products.hidden'), value: 'hidden' },
  ]);

  protected toggleLayout(): void {
    this.transitions.run(() =>
      this.viewLayout.update((x) => (x === 'compact' ? 'grid' : 'compact')),
    );
  }

  categoryChanges(e: MatChipSelectionChange): void {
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
    const dialogTitle = product?.id
      ? this.i18n.t('console.products.detail')
      : this.i18n.t('console.products.add');
    this.dialog
      .open<
        ProductDetailDialog,
        ProductDetailDialogData,
        ProductDetailDialogResult
      >(Dialog, {
        width: '680px',
        maxWidth: '95vw',
        viewContainerRef: this.viewContainerRef,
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
          this.store.reload();
        }
      });
  }
}
