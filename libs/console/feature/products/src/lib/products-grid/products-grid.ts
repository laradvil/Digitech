import { DatePipe } from '@angular/common';
import { Component, inject, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatRippleModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  LocalizationService,
  NotificationService,
  PosCurrencyPipe,
} from '@lib/console-core';
import { ProductCategoriesStore, ProductStore } from '@lib/console-data-access';
import { Product } from '@lib/console-domain';
import {
  PosCascadeItemDirective,
  PosInteractiveCardDirective,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui-common';

@Component({
  selector: 'pos-console-feature-products-grid',
  templateUrl: './products-grid.html',
  styleUrl: './products-grid.css',
  imports: [
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatRippleModule,
    MatTooltipModule,
    PosCascadeItemDirective,
    PosCurrencyPipe,
    PosInteractiveCardDirective,
    PosToneDirective,
    StatusBadge,
  ],
})
export class ProductsGrid {
  readonly store = inject(ProductStore);
  readonly catStore = inject(ProductCategoriesStore);
  protected readonly i18n = inject(LocalizationService);
  private readonly notify = inject(NotificationService);
  readonly open = output<Product>();

  protected tint(color: string, percent: number): string {
    return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
  }

  protected async toggleVisibility(product: Product): Promise<void> {
    try {
      const updated = await this.store.toggleItemVisibility(product);
      this.notify.success(
        this.i18n.t(
          updated.isActive
            ? 'console.products.activated'
            : 'console.products.markedHidden',
          { name: updated.name },
        ),
      );
    } catch (e) {
      this.notify.error(e);
    }
  }
}
