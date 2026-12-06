import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
  RouteTransitionService,
} from '@lib/console-core';
import { AuthRepo, OrderStore } from '@lib/console-data-access';
import type { Order } from '@lib/shared-domain';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { NewOrderDialog } from './new-order-dialog/new-order-dialog';
import { OrderPaymentDialog } from './order-payment-dialog/order-payment-dialog';
import { OrdersPage } from './orders.page';

function setup() {
  let query: Record<string, unknown> = {};
  const store = {
    items: signal([]),
    total: signal(0),
    stats: signal({
      active: 0,
      completed: 0,
      canceled: 0,
      totalVolume: 0,
    }),
    resource: {
      isLoading: signal(false),
      error: signal<unknown>(undefined),
      hasValue: signal(true),
    },
    statsResource: {
      isLoading: signal(false),
      error: signal<unknown>(undefined),
    },
    patchQuery: vi.fn((changes: Record<string, unknown>) => {
      query = { ...query, ...changes };
    }),
    reloadAll: vi.fn(),
  };
  const localization = {
    t: (key: string) => key,
    tPlural: (key: string) => key,
    locale: () => 'en-US',
    formatDate: () => '',
    formatNumber: (value: number) => String(value),
    formatCurrency: (value: number) => String(value),
  };
  const dialogOpen = vi.fn();

  TestBed.configureTestingModule({
    imports: [OrdersPage],
    providers: [
      { provide: OrderStore, useValue: store },
      { provide: AuthRepo, useValue: { currentUser: signal(null) } },
      {
        provide: BreakpointService,
        useValue: { sm: signal(true), md: signal(true) },
      },
      { provide: LocalizationService, useValue: localization },
      {
        provide: RouteTransitionService,
        useValue: { run: (fn: () => void) => fn() },
      },
      {
        provide: NotificationService,
        useValue: {
          info: vi.fn(),
          success: vi.fn(),
          warning: vi.fn(),
          error: vi.fn(),
        },
      },
      { provide: MatDialog, useValue: { open: dialogOpen } },
    ],
  });

  const fixture = TestBed.createComponent(OrdersPage);
  return {
    component: fixture.componentInstance,
    store,
    dialogOpen,
    currentQuery: () => query,
  };
}

describe('OrdersPage refresh', () => {
  it('reloads the active query without patching or resetting its filters', () => {
    const { component, store, currentQuery } = setup();
    component.switchTab('PAID');
    component.onSpecificDatePicked(new Date(2026, 2, 4));
    component.setActiveOrderSort('time-asc');
    component.onPageChange({ pageIndex: 2, pageSize: 25, length: 100 });
    const activeQuery = currentQuery();
    const patchCount = store.patchQuery.mock.calls.length;

    component.refreshOrders();

    expect(store.reloadAll).toHaveBeenCalledOnce();
    expect(store.patchQuery).toHaveBeenCalledTimes(patchCount);
    expect(currentQuery()).toEqual(activeQuery);
  });

  it('blocks duplicate reloads while loading and allows retry after failure', () => {
    const { component, store } = setup();
    store.resource.isLoading.set(true);

    component.refreshOrders();
    expect(store.reloadAll).not.toHaveBeenCalled();

    store.resource.isLoading.set(false);
    store.resource.error.set(new Error('offline'));
    expect(component.queueFailed()).toBe(true);

    component.refreshOrders();
    expect(store.reloadAll).toHaveBeenCalledOnce();
  });

  it('hands a newly created pending order to the existing payment dialog', async () => {
    const order: Order = {
      id: 'ord-new',
      cashierId: 'cashier-1',
      items: [
        {
          productId: 'product-1',
          name: 'Coffee',
          unitPrice: 2500,
          quantity: 1,
          subtotal: 2500,
        },
      ],
      subtotal: 2500,
      discount: 0,
      tax: 0,
      total: 2500,
      status: 'PENDING',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    const { component, dialogOpen, currentQuery } = setup();
    dialogOpen
      .mockReturnValueOnce({
        afterClosed: () => of({ order, checkout: true }),
      })
      .mockReturnValue({ afterClosed: () => of(null) });

    await component.openNewOrder();
    await vi.waitFor(() => expect(dialogOpen).toHaveBeenCalledTimes(2));

    expect(dialogOpen.mock.calls[0]?.[0]).toBe(NewOrderDialog);
    expect(dialogOpen.mock.calls[1]?.[0]).toBe(OrderPaymentDialog);
    expect(currentQuery()).toMatchObject({
      status: 'PENDING',
      pageIndex: 0,
      sort: 'time-desc',
    });
  });
});
