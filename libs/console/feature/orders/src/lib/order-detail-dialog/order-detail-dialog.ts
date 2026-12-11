import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService, PosCurrencyPipe } from '@lib/console-core';
import { Order } from '@lib/console-domain';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import {
  PosCyberSurfaceDirective,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui-common';

import {
  getDisplayOrderId,
  getOrderCashierDisplay,
  orderStatusIcon,
  orderStatusTone,
} from '../orders-helpers';

export type OrderDetailDialogAction = 'pay' | 'cancel' | 'print';
export interface OrderDetailDialogData {
  readonly order: Order;
  readonly readOnly?: boolean;
}

@Component({
  selector: 'pos-order-detail-dialog',
  templateUrl: './order-detail-dialog.html',
  styleUrl: './order-detail-dialog.css',
  imports: [
    DatePipe,
    DialogShell,
    MatButtonModule,
    MatExpansionModule,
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
    MatDialogRef<OrderDetailDialog, OrderDetailDialogAction | null>,
  );
  private readonly data = inject<OrderDetailDialogData>(MAT_DIALOG_DATA);

  protected readonly order = this.data.order;
  protected readonly readOnly = this.data.readOnly ?? false;
  protected readonly tone = computed(() => orderStatusTone(this.order.status));
  protected readonly statusIcon = computed(() =>
    orderStatusIcon(this.order.status),
  );
  protected readonly displayId = getDisplayOrderId(this.order.id);
  protected readonly cashierName = getOrderCashierDisplay(this.order);

  protected close(action: OrderDetailDialogAction | null = null): void {
    this.dialogRef.close(action);
  }
}
