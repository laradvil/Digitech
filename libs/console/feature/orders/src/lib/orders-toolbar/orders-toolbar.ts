import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MatDatepickerInputEvent,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import { MatIcon } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { PosCurrencyPipe } from '@lib/console-core';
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
        return 'Status (Pending first)';
      case 'time-asc':
        return 'Oldest first';
      default:
        return 'Newest first';
    }
  });

  protected readonly statusSummaryLabel = computed(() => {
    switch (this.selectedStatus()) {
      case 'PENDING':
        return 'active';
      case 'PAID':
        return 'completed';
      case 'CANCELED':
        return 'canceled';
    }
  });

  protected onDatePicked(event: MatDatepickerInputEvent<Date>): void {
    if (event.value) {
      this.specificDatePicked.emit(event.value);
    }
  }
}
