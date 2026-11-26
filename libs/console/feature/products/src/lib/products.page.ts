import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouteTransitionService } from '@lib/console-core';
import {
  ProductCategoriesStore as CategoryStore,
  ProductCategoryRepo,
  ProductStore,
} from '@lib/console-data-access';
import { Id, Product, ViewLayout, VisibilityFilter } from '@lib/shared-domain';

@Component({
  selector: 'pos-console-feature-products-page',
  templateUrl: './products.page.html',
  styleUrl: './products.page.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    CurrencyPipe,
    DatePipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTooltipModule,
  ],
})
export class ProductsPage {
  readonly catRepo = inject(ProductCategoryRepo);
  readonly snackBar = inject(MatSnackBar);
  readonly transitions = inject(RouteTransitionService);
  readonly store = inject(ProductStore);
  readonly catStore = inject(CategoryStore);
  readonly products = computed(() => {
    const visibility = this.visibility();
    return this.store.items().filter((item) => {
      if (visibility === 'hidden') return !item.isActive;
      return item;
    });
  });
  readonly productsCount = computed(() => {
    return this.products().length;
  });

  readonly viewLayout = signal<ViewLayout>('grid');
  readonly search = signal('');
  readonly categoryIds = signal<Id[]>([]);
  readonly visibility = signal<VisibilityFilter>('all');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(5);

  protected readonly pageSizeOptions = [4, 8, 12, 24];

  readonly hasActiveQuery = computed(() => {
    if (!this.store.query.hasValue()) return false;
    const value = this.store.query.value();
    return (
      value.search.trim() ||
      value.categoryIds.length > 0 ||
      value.visibility !== 'all'
    );
  });

  protected toggleLayout(): void {
    this.transitions.run(() =>
      this.viewLayout.update((x) => {
        return x === 'compact' ? 'grid' : 'compact';
      }),
    );
  }

  protected toggleCategory(id: string): void {
    this.categoryIds.update((ids) => {
      return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    });
  }

  protected async toggleVisibility(product: Product) {
    const next = !product.isActive;
    await this.store.setProductActive(product.id, next);
    this.snackBar.open(
      `${product.sku} marked as ${next ? 'ACTIVE' : 'HIDDEN'}`,
      'OK',
      {
        duration: 2000,
      },
    );
  }

  onPageChange(e: PageEvent): void {
    console.warn('Page changes', e);
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }

  protected tint(color: string, percent: number): string {
    return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
  }

  protected resetQuery(): void {
    this.search.set('');
    this.categoryIds.set([]);
    this.visibility.set('all');
    this.pageIndex.set(0);
    this.pageSize.set(5);
  }

  openDetail(product: Product): void {
    console.log('TODO: //', product);
  }

  constructor() {
    effect(() => {
      if (this.catStore.categories().length) {
        console.log('Visibility', this.visibility());
        this.store.setQuery({
          search: this.search(),
          categoryIds: this.categoryIds(),
          visibility: this.visibility(),
          pageIndex: this.pageIndex(),
          pageSize: this.pageSize(),
          sort: 'createdAt',
        });
      }
    });
    // TODO: Load categories at global level!
    this.catRepo
      .getProductCategories()
      .pipe(takeUntilDestroyed())
      .subscribe((resp) => {
        this.catStore.setCategories(resp);
      });
  }
}
