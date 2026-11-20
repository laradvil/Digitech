import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BreakpointService, RouteTransitionService } from '@lib/console-core';
import {
  ProductCategoriesStore,
  ProductCategoryRepo,
} from '@lib/console-data-access';
import { FilterPill } from '@lib/console-ui-filter-pill';
import { SimpleSearch } from '@lib/console-ui-simple-search';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import { ProductCategory, ViewLayout } from '@lib/shared-domain';

import { CategoriesGrid } from './categories-grid/categories-grid';
import { CategoriesTable } from './categories-table/categories-table';
import { CategoryForm } from './category-form/category-form';
import { FilterType } from './helper.type';

@Component({
  selector: 'pos-console-feature-product-categories-page',
  templateUrl: './product-categories.page.html',
  styleUrl: './product-categories.page.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatButtonToggleModule,
    MatTableModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTooltipModule,
    MatSnackBarModule,

    FilterPill,
    SimpleTabs,
    SimpleSearch,
    CategoriesGrid,
    CategoriesTable,
    CategoryForm,
  ],
})
export class ProductCategoriesPage {
  readonly bp = inject(BreakpointService);
  readonly repo = inject(ProductCategoryRepo);
  readonly snackBar = inject(MatSnackBar);
  readonly transitions = inject(RouteTransitionService);
  readonly store = inject(ProductCategoriesStore);
  readonly tabOptions: TabOptions = [
    { label: 'Grid', value: 'grid', icon: 'grid_view' },
    { label: 'Compact', value: 'compact', icon: 'table_rows' },
  ];
  readonly filterOptions: readonly { label: string; value: FilterType }[] = [
    { label: 'All Categories', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Has Image', value: 'with-image' },
    { label: 'Icon Only', value: 'no-image' },
  ];

  readonly viewLayout = signal<ViewLayout>('grid');
  readonly editMode = signal(false);
  readonly activeFilter = signal<FilterType>('all');
  readonly searchQuery = signal<string>('');
  readonly selectedCategoryId = signal<string>('cat-101');

  readonly filteredCategories = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const filter = this.activeFilter();
    return this.store.categories().filter((cat) => {
      if (filter === 'active' && !cat.active) return false;
      if (filter === 'with-image' && !cat.imageUrl) return false;
      if (filter === 'no-image' && cat.imageUrl) return false;
      if (query) {
        return (
          cat.name.toLowerCase().includes(query) ||
          cat.code.toLowerCase().includes(query)
        );
      }
      return true;
    });
  });

  protected toggleLayout(mode: ViewLayout): void {
    this.transitions.run(() => this.viewLayout.set(mode));
  }

  readonly selectedCategory = computed(
    () =>
      this.store.categories().find((c) => c.id === this.selectedCategoryId()) ??
      null,
  );

  selectCategory(cat: ProductCategory): void {
    this.selectedCategoryId.set(cat.id);
    this.editMode.set(true);
  }

  private __cachedPrevious?: ProductCategory | null;

  enterCreateMode(): void {
    this.__cachedPrevious = this.selectedCategory();
    this.selectedCategoryId.set('');
    this.editMode.set(false);
  }

  cancelCreateMode(): void {
    const previousSelected =
      this.__cachedPrevious || this.store.categories()[0];
    this.selectCategory(previousSelected);
    this.__cachedPrevious = null;
  }

  deleteSelectedCategory(): void {
    const items = this.store.categories();
    if (items.length <= 1) {
      this.notify('CANNOT DELETE LAST REMAINING CATEGORY');
      return;
    }
    const target = this.selectedCategory();
    const remaining = items.filter((c) => c.id !== this.selectedCategoryId());
    this.store.setCategories(remaining);
    this.selectedCategoryId.set(remaining[0].id);
    this.notify(`REMOVED: ${target?.name.toUpperCase() ?? 'NODE'}`);
  }

  // TODO: move to form comp
  private notify(message: string): void {
    this.snackBar.open(message, 'OK', {
      duration: 2600,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }

  constructor() {
    this.repo
      .getProductCategories()
      .pipe(takeUntilDestroyed())
      .subscribe((resp) => {
        this.store.setCategories(resp);
        if (resp.length) {
          this.selectCategory(resp[0]);
        }
      });
  }
}
