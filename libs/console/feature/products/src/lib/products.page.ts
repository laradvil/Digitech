import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  Component,
  computed,
  debounced,
  effect,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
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
  ProductCategoriesStore,
  ProductCategoryRepo,
  ProductStore,
} from '@lib/console-data-access';
import {
  Id,
  Product,
  ProductQuery,
  ViewLayout,
  VisibilityFilter,
} from '@lib/shared-domain';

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
  readonly catStore = inject(ProductCategoriesStore);

  readonly search = signal('');
  readonly categoryIds = signal<Id[]>([]);
  readonly visibility = signal<VisibilityFilter>('all');
  readonly pageIndex = signal(1);
  readonly pageSize = signal(10);
  readonly viewLayout = signal<ViewLayout>('grid');

  protected readonly pageSizeOptions = [4, 8, 12, 24];

  readonly query = debounced(
    computed<ProductQuery>(() => ({
      search: this.search(),
      categoryIds: this.categoryIds(),
      visibility: this.visibility(),
      pageSize: this.pageSize(),
      pageIndex: this.pageIndex(),
    })),
    100,
  );

  readonly hasActiveQuery = computed(() => {
    const q = this.query.value();
    return Boolean(
      q.search.trim() || q.categoryIds.length > 0 || q.visibility !== 'all',
    );
  });

  constructor() {
    // TODO: Load categories at global level!
    this.catRepo.getProductCategories().subscribe((resp) => {
      this.catStore.setCategories(resp);
    });

    effect((onCleanup) => {
      const query = this.query.value();
      this.store.setQuery(query);
      onCleanup(() => this.store.setQuery(undefined));
    });
  }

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
    await this.store.setActive(product.id, next);
    this.snackBar.open(
      `${product.sku} marked as ${next ? 'ACTIVE' : 'HIDDEN'}`,
      'OK',
      {
        duration: 2000,
      },
    );
  }

  onPageChange(e: PageEvent): void {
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
    this.pageIndex.set(1);
    this.pageSize.set(10);
  }

  openDetail(product: Product): void {
    console.log('TODO: //', product);
  }
}
