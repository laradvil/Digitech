import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
  BreakpointService,
  NotificationService,
  RouteTransitionService,
} from '@lib/console-core';
import { ProductCategoriesStore } from '@lib/console-data-access';
import { FilterPill } from '@lib/console-ui-filter-pill';
import { SimpleSearch } from '@lib/console-ui-simple-search';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import {
  ProductCategory,
  ProductCategoryVisibility,
  ViewLayout,
} from '@lib/shared-domain';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
  StatusBadge,
} from '@lib/shared-ui';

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
  private readonly notify = inject(NotificationService);
  readonly transitions = inject(RouteTransitionService);
  readonly store = inject(ProductCategoriesStore);

  readonly totalItems = computed(() => {
    if (!this.store.resource.hasValue()) return 0;
    return this.store.resource.value().items.length;
  });

  readonly tabOptions: TabOptions = [
    { label: 'Grid', value: 'grid', icon: 'grid_view' },
    { label: 'Compact', value: 'compact', icon: 'table_rows' },
  ];

  readonly filterOptions: FilterOptions = [
    { label: 'All Categories', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Has Image', value: 'with-image' },
    { label: 'Icon Only', value: 'no-image' },
  ];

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
  }

  enterCreateMode(): void {
    this.cachedPrevious = this.selectedCategory();
    this.selectedCategoryId.set('');
    this.editMode.set(false);
  }

  cancelCreateMode(): void {
    const previousSelected = this.cachedPrevious || this.store.items()[0];
    if (previousSelected) {
      this.selectCategory(previousSelected);
    }
    this.cachedPrevious = null;
  }

  deleteSelectedCategory(): void {
    const target = this.selectedCategory();
    if (!this.store.resource.hasValue() || !target?.id) return;
    this.store.removeItem(target.id);
    this.notify.success(`Removed: ${target.name.toUpperCase()}`);
  }
}
