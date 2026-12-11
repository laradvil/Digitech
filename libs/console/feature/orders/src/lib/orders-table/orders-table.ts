import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRipple } from '@angular/material/core';
import { MatTableModule } from '@angular/material/table';
import { LocalizationService, PosCurrencyPipe } from '@lib/console-core';
import { Id, Order } from '@lib/console-domain';
import { PosCyberSurfaceDirective, StatusBadge } from '@lib/shared-ui-common';

import { OrdersBulkBar } from '../orders-bulk-bar/orders-bulk-bar';
import {
  getDisplayOrderId,
  orderStatusIcon,
  orderStatusTone,
} from '../orders-helpers';

@Component({
  selector: 'pos-orders-table',
  templateUrl: './orders-table.html',
  styleUrl: './orders-table.css',
  imports: [
    DatePipe,
    MatCheckboxModule,
    MatRipple,
    MatTableModule,
    OrdersBulkBar,
    PosCurrencyPipe,
    PosCyberSurfaceDirective,
    StatusBadge,
  ],
})
export class OrdersTable {
  protected readonly i18n = inject(LocalizationService);

  readonly orders = input.required<readonly Order[]>();
  readonly selectedOrderIds = input.required<readonly Id[]>();
  readonly selectedCurrentOrders = input.required<readonly Order[]>();
  readonly pendingCount = input.required<number>();
  readonly cancelableCount = input.required<number>();
  readonly printableCount = input.required<number>();
  readonly animKey = input(0);
  readonly readOnly = input(false);

  readonly toggleSelectAll = output<boolean>();
  readonly toggleOrderSelect = output<Id>();
  readonly clearSelection = output<void>();
  readonly confirmSelected = output<void>();
  readonly cancelSelected = output<void>();
  readonly printSelected = output<void>();
  readonly rowClick = output<Order>();

  protected readonly displayedColumns = computed(() => [
    ...(this.readOnly() ? [] : ['select']),
    'orderId',
    'customerName',
    'items',
    'status',
    'createdAt',
    'total',
  ]);

  protected readonly allSelected = computed(
    () =>
      this.orders().length > 0 &&
      this.orders().every((order) =>
        this.selectedOrderIds().some((id) => id === order.id),
      ),
  );

  protected readonly someSelected = computed(
    () =>
      this.orders().some((order) =>
        this.selectedOrderIds().some((id) => id === order.id),
      ) && !this.allSelected(),
  );

  protected readonly statusTone = orderStatusTone;
  protected readonly statusIcon = orderStatusIcon;
  protected readonly displayOrderId = getDisplayOrderId;
  protected statusLabel(status: Order['status']): string {
    const key =
      status === 'PENDING'
        ? 'active'
        : status === 'PAID'
          ? 'completed'
          : 'canceled';
    return this.i18n.t(`console.orders.status.${key}`);
  }

  protected isSelected(id: Id): boolean {
    return this.selectedOrderIds().some((selectedId) => selectedId === id);
  }
}
