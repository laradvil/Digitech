import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService, PosCurrencyPipe } from '@lib/console-core';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { Order } from '@lib/shared-domain';
import {
  PosCyberSurfaceDirective,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui';

import {
  getDisplayOrderId,
  getOrderCashierDisplay,
  orderStatusIcon,
  orderStatusTone,
} from '../orders-helpers';

export type OrderDetailAction = 'confirm' | 'cancel' | 'print';

export interface OrderDetailDialogData {
  readonly order: Order;
}

@Component({
  selector: 'pos-order-detail-dialog',
  templateUrl: './order-detail-dialog.html',
  styleUrl: './order-detail-dialog.css',
  imports: [
    DatePipe,
    DialogShell,
    MatButtonModule,
    MatIcon,
    PosCurrencyPipe,
    PosCyberSurfaceDirective,
    PosToneDirective,
    StatusBadge,
  ],
})
export class OrderDetailDialog {
  protected readonly i18n = inject(LocalizationService);
  private readonly dialogRef = inject(
    MatDialogRef<OrderDetailDialog, OrderDetailAction | null>,
  );
  private readonly data = inject<OrderDetailDialogData>(MAT_DIALOG_DATA);

  protected readonly order = this.data.order;
  protected readonly tone = computed(() => orderStatusTone(this.order.status));
  protected readonly statusIcon = computed(() =>
    orderStatusIcon(this.order.status),
  );
  protected readonly displayId = getDisplayOrderId(this.order.id);
  protected readonly cashierName = getOrderCashierDisplay(this.order);

  protected close(action: OrderDetailAction | null = null): void {
    this.dialogRef.close(action);
  }
}
