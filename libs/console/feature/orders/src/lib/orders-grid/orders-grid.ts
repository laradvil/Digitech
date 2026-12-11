import { DatePipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService, PosCurrencyPipe } from '@lib/console-core';
import { Order } from '@lib/console-domain';
import {
  PosCascadeItemDirective,
  PosCyberSurfaceDirective,
  PosInteractiveCardDirective,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui-common';

import {
  getDisplayOrderId,
  getFirstOrderNote,
  getOrderCashierDisplay,
  orderStatusIcon,
  orderStatusTone,
} from '../orders-helpers';

@Component({
  selector: 'pos-orders-grid',
  templateUrl: './orders-grid.html',
  styleUrl: './orders-grid.css',
  imports: [
    DatePipe,
    MatIcon,
    PosCascadeItemDirective,
    PosCurrencyPipe,
    PosCyberSurfaceDirective,
    PosInteractiveCardDirective,
    PosToneDirective,
    StatusBadge,
  ],
})
export class OrdersGrid {
  protected readonly i18n = inject(LocalizationService);

  readonly orders = input.required<readonly Order[]>();
  readonly animKey = input(0);

  readonly selectOrder = output<Order>();

  protected readonly statusTone = orderStatusTone;
  protected readonly statusIcon = orderStatusIcon;
  protected statusLabel(status: Order['status']): string {
    const key =
      status === 'PENDING'
        ? 'active'
        : status === 'PAID'
          ? 'completed'
          : 'canceled';
    return this.i18n.t(`console.orders.status.${key}`);
  }
  protected readonly displayOrderId = getDisplayOrderId;
  protected readonly cashierName = getOrderCashierDisplay;
  protected readonly firstNote = getFirstOrderNote;
}
