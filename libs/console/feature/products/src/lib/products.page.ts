import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouteTransitionService } from '@lib/console-core';
import {
  ProductCategoriesStore as CategoryStore,
  ProductCategoryRepo,
  ProductRepo,
  ProductStore,
} from '@lib/console-data-access';
import { Product, ViewLayout } from '@lib/shared-domain';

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
  readonly repo = inject(ProductRepo);
  readonly store = inject(ProductStore);
  readonly catRepo = inject(ProductCategoryRepo);
  readonly transitions = inject(RouteTransitionService);
  readonly catStore = inject(CategoryStore);
  readonly viewLayout = signal<ViewLayout>('grid');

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

  openDetail(product: Product): void {
    console.log('TODO: //', product);
  }

  constructor() {
    this.catRepo
      // TODO: Load categories at global level!
      .getProductCategories()
      .pipe(takeUntilDestroyed())
      .subscribe((resp) => {
        this.catStore.setCategories(resp);
      });
  }
}
