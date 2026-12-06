import { Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MatDatepickerInputEvent,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import { MatIcon } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { LocalizationService, PosCurrencyPipe } from '@lib/console-core';
import { OrderStatus } from '@lib/shared-domain';
import { PosCyberSurfaceDirective, PosToneDirective } from '@lib/shared-ui';

import {
  ActiveOrderSort,
  DateFilterMode,
  OrderTabCounts,
} from '../orders-helpers';

@Component({
  selector: 'pos-orders-toolbar',
  templateUrl: './orders-toolbar.html',
  styleUrl: './orders-toolbar.css',
  imports: [
    MatButtonModule,
    MatDatepickerModule,
    MatIcon,
    MatMenuModule,
    PosCurrencyPipe,
    PosCyberSurfaceDirective,
    PosToneDirective,
  ],
})
export class OrdersToolbar {
  protected readonly i18n = inject(LocalizationService);
  readonly selectedStatus = input.required<OrderStatus>();
  readonly counts = input.required<OrderTabCounts>();
  readonly dateFilterMode = input.required<DateFilterMode>();
  readonly selectedDateAsDate = input.required<Date>();
  readonly displayDateLabel = input.required<string>();
  readonly visibleCount = input.required<number>();
  readonly totalVolume = input.required<number>();
  readonly activeOrderSort = input.required<ActiveOrderSort>();

  readonly statusChange = output<OrderStatus>();
  readonly previousDay = output<void>();
  readonly nextDay = output<void>();
  readonly dateRangeModeChange = output<DateFilterMode>();
  readonly specificDatePicked = output<Date>();
  readonly sortChange = output<ActiveOrderSort>();

  protected readonly activeOrderSortLabel = computed(() => {
    switch (this.activeOrderSort()) {
      case 'status':
        return this.i18n.t('console.orders.pendingFirst');
      case 'time-asc':
        return this.i18n.t('console.orders.oldestFirst');
      default:
        return this.i18n.t('console.orders.newestFirst');
    }
  });

  protected readonly statusSummaryLabel = computed(() => {
    switch (this.selectedStatus()) {
      case 'PENDING':
        return this.i18n.t('console.orders.status.active');
      case 'PAID':
        return this.i18n.t('console.orders.status.completed');
      case 'CANCELED':
        return this.i18n.t('console.orders.status.canceled');
    }
  });

  protected onDatePicked(event: MatDatepickerInputEvent<Date>): void {
    if (event.value) {
      this.specificDatePicked.emit(event.value);
    }
  }
}
