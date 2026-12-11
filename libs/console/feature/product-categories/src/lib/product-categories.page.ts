import {
  Component,
  computed,
  inject,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
  RouteTransitionService,
} from '@lib/console-core';
import { ProductCategoriesStore } from '@lib/console-data-access';
import type {
  ProductCategory,
  ProductCategoryVisibility,
} from '@lib/console-domain';
import { FilterPill } from '@lib/console-ui-filter-pill';
import { SimpleSearch } from '@lib/console-ui-simple-search';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
  StatusBadge,
  ViewLayout,
} from '@lib/shared-ui-common';

import { CategoriesGrid } from './categories-grid/categories-grid';
import { CategoriesTable } from './categories-table/categories-table';
import { CategoryForm } from './category-form/category-form';

type FilterOptions = readonly {
  label: string;
  value: ProductCategoryVisibility;
}[];

@Component({
  selector: 'pos-console-feature-product-categories-page',
  templateUrl: './product-categories.page.html',
  styleUrl: './product-categories.page.css',
  imports: [
    CategoriesGrid,
    CategoriesTable,
    CategoryForm,
    EmptyState,
    FilterPill,
    LoadingState,
    MatButtonModule,
    MatIconModule,
    PageHeader,
    PosCyberSurfaceDirective,
    SimpleSearch,
    SimpleTabs,
    StatusBadge,
  ],
})
export class ProductCategoriesPage {
  readonly bp = inject(BreakpointService);
  readonly i18n = inject(LocalizationService);
  private readonly notify = inject(NotificationService);
  readonly transitions = inject(RouteTransitionService);
  readonly store = inject(ProductCategoriesStore);
  private readonly dialog = inject(MatDialog);
  private readonly categoryEditorTemplate = viewChild<TemplateRef<unknown>>(
    'categoryEditorTemplate',
  );
  private categoryEditorDialog?: MatDialogRef<unknown>;

  readonly totalItems = this.store.total;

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

  readonly filterOptions = computed<FilterOptions>(() => [
    { label: this.i18n.t('console.categories.all'), value: 'all' },
    { label: this.i18n.t('console.categories.active'), value: 'active' },
    { label: this.i18n.t('console.categories.hasImage'), value: 'with-image' },
    { label: this.i18n.t('console.categories.iconOnly'), value: 'no-image' },
  ]);

  readonly viewLayout = signal<ViewLayout>('grid');
  readonly editMode = signal(false);
  readonly selectedCategoryId = signal<string>('cat-101');

  readonly selectedCategory = computed(
    () =>
      this.store.items().find((c) => c.id === this.selectedCategoryId()) ??
      null,
  );

  private cachedPrevious?: ProductCategory | null;

  constructor() {
    if (this.store.resource.hasValue()) {
      const first = this.store.resource.value().items[0];
      if (first) {
        this.selectCategory(first);
      }
    }
  }

  protected toggleLayout(mode: ViewLayout): void {
    this.transitions.run(() => this.viewLayout.set(mode));
  }

  selectCategory(cat: ProductCategory): void {
    this.selectedCategoryId.set(cat.id);
    this.editMode.set(true);
    if (!this.bp.lg()) this.openCategoryEditor();
  }

  enterCreateMode(): void {
    this.cachedPrevious = this.selectedCategory();
    this.selectedCategoryId.set('');
    this.editMode.set(false);
    if (!this.bp.lg()) this.openCategoryEditor();
  }

  cancelCreateMode(): void {
    const previousSelected = this.cachedPrevious || this.store.items()[0];
    if (previousSelected) {
      this.selectCategory(previousSelected);
    }
    this.cachedPrevious = null;
  }

  openCategoryEditor(): void {
    const template = this.categoryEditorTemplate();
    if (this.categoryEditorDialog || !template) return;
    this.categoryEditorDialog = this.dialog.open(template, {
      width: 'min(680px, 96vw)',
      maxWidth: '96vw',
      maxHeight: '92vh',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      ariaLabel: this.i18n.t(
        this.editMode() ? 'console.categories.edit' : 'console.categories.new',
      ),
      autoFocus: 'first-tabbable',
    });
    this.categoryEditorDialog.afterClosed().subscribe(() => {
      this.categoryEditorDialog = undefined;
      if (this.editMode()) {
        const selected = this.selectedCategory();
        if (selected) this.selectedCategoryId.set(selected.id);
      }
    });
  }

  closeCategoryEditor(): void {
    this.categoryEditorDialog?.close();
  }

  async deleteSelectedCategory(): Promise<void> {
    const target = this.selectedCategory();
    if (!this.store.resource.hasValue() || !target?.id) return;
    try {
      await this.store.removeItem(target.id);
      this.notify.success(
        this.i18n.t('console.categories.removed', {
          name: target.name.toLocaleUpperCase(this.i18n.locale()),
        }),
      );
    } catch (e) {
      this.notify.error(e);
    }
  }
}
