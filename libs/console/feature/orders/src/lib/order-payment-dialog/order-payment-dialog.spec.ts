import { signal, ViewContainerRef } from '@angular/core';
import type { Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  MatDialog,
  MatDialogRef,
  MAT_DIALOG_DATA,
} from '@angular/material/dialog';
import { LocalizationService, NotificationService } from '@console/core';
import { AuthRepo, OrderStore } from '@console/data-access';
import type { Order, PaymentCompletion } from '@console/domain';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { OrderPaymentDialog } from './order-payment-dialog';

const pendingOrder: Order = {
  id: 'ord-pending',
  workspaceId: 'ws-default',
  cashierId: 'cashier-1',
  items: [
    {
      productId: 'product-coffee',
      name: 'Coffee',
      unitPrice: 2500,
      quantity: 1,
      subtotal: 2500,
    },
  ],
  subtotal: 2500,
  discount: 0,
  tax: 0,
  taxRatePercent: 0,
  total: 2500,
  status: 'PENDING',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const completion: PaymentCompletion = {
  order: { ...pendingOrder, status: 'PAID' },
  payment: {
    id: 'payment-1',
    workspaceId: 'ws-default',
    requestId: 'request-1',
    orderId: pendingOrder.id,
    method: 'CASH',
    amountDue: pendingOrder.total,
    amountPaid: pendingOrder.total,
    change: 0,
    status: 'SUCCESS',
    paidAt: '2026-01-01T00:01:00Z',
  },
  transaction: {
    id: 'transaction-1',
    workspaceId: 'ws-default',
    orderId: pendingOrder.id,
    paymentId: 'payment-1',
    status: 'SUCCEEDED',
    total: pendingOrder.total,
    receiptId: 'receipt-1',
    cashierId: pendingOrder.cashierId,
    completedAt: '2026-01-01T00:01:00Z',
  },
  receipt: {
    id: 'receipt-1',
    transactionId: 'transaction-1',
    receiptNumber: 'POS-20260101-0001',
    orderId: pendingOrder.id,
    storeName: 'Posisu',
    cashierName: 'Cashier',
    lines: [
      {
        name: 'Coffee',
        quantity: 1,
        unitPrice: pendingOrder.total,
        subtotal: pendingOrder.total,
      },
    ],
    subtotal: pendingOrder.subtotal,
    discount: 0,
    tax: 0,
    taxRatePercent: 0,
    total: pendingOrder.total,
    paymentMethod: 'CASH',
    amountPaid: pendingOrder.total,
    change: 0,
    issuedAt: '2026-01-01T00:01:00Z',
  },
};

interface PaymentDialogTestApi {
  completion: Signal<PaymentCompletion | undefined>;
  confirmPayment(event: Event): Promise<void>;
  printReceipt(): void;
}

describe('OrderPaymentDialog receipt flow', () => {
  it('records payment once and permits retry when receipt printing is blocked', async () => {
    TestBed.resetTestingModule();
    const completePayment = vi.fn().mockResolvedValue(completion);
    const notifyError = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: pendingOrder },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        {
          provide: MatDialog,
          useValue: {
            open: vi.fn().mockReturnValue({ afterClosed: () => of(true) }),
          },
        },
        { provide: OrderStore, useValue: { completePayment } },
        { provide: AuthRepo, useValue: { currentUser: signal(null) } },
        {
          provide: LocalizationService,
          useValue: {
            t: (key: string) => key,
            tPlural: (key: string) => key,
            locale: () => 'en-US',
            formatDate: () => 'Jan 1, 2026',
            formatNumber: (value: number) => String(value),
            formatCurrency: (value: number) => String(value),
          },
        },
        {
          provide: NotificationService,
          useValue: {
            success: vi.fn(),
            info: vi.fn(),
            error: notifyError,
          },
        },
        { provide: ViewContainerRef, useValue: {} },
      ],
    });

    const component = TestBed.runInInjectionContext(
      () => new OrderPaymentDialog(),
    ) as unknown as PaymentDialogTestApi;
    await component.confirmPayment(new Event('submit', { cancelable: true }));

    expect(completePayment).toHaveBeenCalledOnce();
    expect(component.completion()?.receipt.receiptNumber).toBe(
      completion.receipt.receiptNumber,
    );

    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    try {
      component.printReceipt();
      component.printReceipt();

      expect(open).toHaveBeenCalledTimes(2);
      expect(completePayment).toHaveBeenCalledOnce();
      expect(notifyError).toHaveBeenCalledTimes(2);
    } finally {
      open.mockRestore();
    }
  });
});
