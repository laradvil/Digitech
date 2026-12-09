import { ViewContainerRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
  RouteTransitionService,
} from '@lib/console-core';
import {
  AccessEvaluator,
  AuthRepo,
  OrderStore,
  RoleAccessService,
} from '@lib/console-data-access';
import {
  type ConsolePermissionInput,
  createBuiltInRolesAndGrantsSeed,
  createUserRoleAssignmentSeed,
  evaluateUserPermissions,
  hasEvaluatedPermission,
  resolveLandingRoute,
} from '@lib/console-domain';
import { DEFAULT_WORKSPACE_ID, type Order, type User } from '@lib/shared-domain';
import { ShellLoaderService } from '@lib/shared-ui-common';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { computeOrderDateRange, getTodayString } from './orders-helpers';
import { OrdersPage } from './orders.page';

function makePendingOrder(): Order {
  return {
    id: 'ord-pending',
    workspaceId: DEFAULT_WORKSPACE_ID,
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
}

function setup(role: User['role'] = 'CASHIER') {
  TestBed.resetTestingModule();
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
    updateOrdersStatus: vi.fn().mockResolvedValue([]),
    completeCashPayments: vi.fn().mockResolvedValue([]),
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
  const navigate = vi.fn().mockResolvedValue(true);
  const shellLoader = {
    openTopLine: vi.fn(),
    closeTopLine: vi.fn(),
  };
  const userObj: User = {
    id: `u-${role.toLowerCase()}`,
    handle: role.toLowerCase(),
    displayName: role,
    email: `${role.toLowerCase()}@posisu.local`,
    role,
    status: 'ACTIVE',
    workspaceId: role === 'ADMIN' ? null : 'ws-default',
    avatarUrl: null,
    bio: null,
    createdAt: '2026-01-01T00:00:00Z',
  };
  const currentUser = signal<User | null>(userObj);
  const seed = createBuiltInRolesAndGrantsSeed(
    DEFAULT_WORKSPACE_ID,
    '2026-01-01T00:00:00Z',
  );
  const snapshot = {
    activeWorkspaceId: DEFAULT_WORKSPACE_ID,
    roles: seed.roles,
    grants: seed.grants,
    assignments: [
      createUserRoleAssignmentSeed(userObj, 'u-admin', '2026-01-01T00:00:00Z'),
    ],
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: OrderStore, useValue: store },
      {
        provide: AuthRepo,
        useValue: { currentUser },
      },
      {
        provide: AccessEvaluator,
        useValue: {
          permissionsFor: (actor: User | null) =>
            evaluateUserPermissions(actor, snapshot),
          can: (
            actor: User | null,
            _ws: string | null,
            perm: ConsolePermissionInput,
          ) => hasEvaluatedPermission(actor, snapshot, perm),
          landingRouteFor: (actor: User | null) =>
            resolveLandingRoute(evaluateUserPermissions(actor, snapshot)),
        },
      },
      RoleAccessService,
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
      { provide: Router, useValue: { navigate } },
      { provide: ViewContainerRef, useValue: {} },
      { provide: ShellLoaderService, useValue: shellLoader },
    ],
  });

  const component = TestBed.runInInjectionContext(() => new OrdersPage());
  return {
    component,
    store,
    dialogOpen,
    navigate,
    shellLoader,
    currentUser,
    currentQuery: () => query,
  };
}

describe('OrdersPage refresh', () => {
  it('shows and hides the shell top-line loader during list loading and manual refresh', async () => {
    const { component, store, shellLoader } = setup();
    store.resource.isLoading.set(true);

    await vi.waitFor(() => {
      expect(shellLoader.openTopLine).toHaveBeenCalledWith(
        'console.orders.refreshing',
        'console.orders.loading',
      );
    });

    store.resource.isLoading.set(false);
    await vi.waitFor(() => {
      expect(shellLoader.closeTopLine).toHaveBeenCalled();
    });

    shellLoader.openTopLine.mockClear();
    store.reloadAll.mockImplementation(() => {
      store.resource.isLoading.set(true);
    });
    component.refreshOrders();

    await vi.waitFor(() => {
      expect(component.ghostLoading()).toBe(true);
      expect(shellLoader.openTopLine).toHaveBeenCalledWith(
        'console.orders.refreshing',
        'console.orders.loading',
      );
    });
  });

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

  it('limits cashiers to the Today date filter', () => {
    const { component } = setup('CASHIER');
    component.setDateRangeMode('yesterday');
    component.onSpecificDatePicked(new Date(2026, 2, 4));
    component.previousDay();
    expect(component.dateFilterMode()).toBe('today');
  });

  it('keeps owner Orders access read-only while allowing date filters', async () => {
    const owner = setup('OWNER');
    expect(owner.component.isReadOnly()).toBe(true);
    expect(owner.component.canCreateOrders()).toBe(false);
    owner.component.setDateRangeMode('yesterday');
    expect(owner.component.dateFilterMode()).toBe('yesterday');

    await owner.component.openNewOrder();
    await owner.component.bulkConfirmSelected();
    await owner.component.bulkCancelSelected();
    owner.component.bulkPrintSelected();
    expect(owner.navigate).not.toHaveBeenCalled();
    expect(owner.store.completeCashPayments).not.toHaveBeenCalled();
    expect(owner.store.updateOrdersStatus).not.toHaveBeenCalled();
  });

  it('resets date scope when an owner session changes to cashier', async () => {
    const owner = setup('OWNER');
    owner.component.setDateRangeMode('yesterday');
    const currentUser = owner.currentUser();
    if (!currentUser) throw new Error('Owner test session must be signed in.');
    owner.currentUser.set({
      ...currentUser,
      role: 'CASHIER',
    });

    await vi.waitFor(() => {
      expect(owner.component.dateFilterMode()).toBe('today');
      expect(owner.currentQuery()).toMatchObject(
        computeOrderDateRange('today', getTodayString()),
      );
    });
  });

  it('opens owner order details without payment or cancellation actions', () => {
    const { component, dialogOpen, store } = setup('OWNER');
    const order = makePendingOrder();
    dialogOpen.mockReturnValue({ afterClosed: () => of('pay') });

    component.openOrderDetailDialog(order);

    expect(dialogOpen).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        data: { order, readOnly: true },
      }),
    );
    expect(dialogOpen).toHaveBeenCalledOnce();
    expect(store.updateOrdersStatus).not.toHaveBeenCalled();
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

  it('routes New order to the dedicated page without opening a dialog', async () => {
    const { component, dialogOpen, navigate } = setup();

    await component.openNewOrder();

    expect(navigate).toHaveBeenCalledWith(['/terminal/orders/new']);
    expect(dialogOpen).not.toHaveBeenCalled();
  });

  it('only opens payment from a pending order in the pending list', async () => {
    const pendingOrder = makePendingOrder();
    const { component, dialogOpen } = setup();
    dialogOpen.mockReturnValue({
      afterClosed: () => of('pay'),
    });

    component.openOrderDetailDialog(pendingOrder);
    await vi.waitFor(() => expect(dialogOpen).toHaveBeenCalledTimes(2));
    expect(dialogOpen.mock.calls[1]?.[1]).toMatchObject({
      data: pendingOrder,
    });

    dialogOpen.mockClear();
    component.switchTab('PAID');
    component.openOrderDetailDialog({ ...pendingOrder, status: 'PAID' });
    await vi.waitFor(() => expect(dialogOpen).toHaveBeenCalledOnce());
    expect(dialogOpen).toHaveBeenCalledOnce();
  });

  it('only allows order cancellation from the pending order list', async () => {
    const pendingOrder = makePendingOrder();
    const { component, dialogOpen, store } = setup();
    dialogOpen
      .mockReturnValueOnce({ afterClosed: () => of('cancel') })
      .mockReturnValueOnce({ afterClosed: () => of(true) });

    component.openOrderDetailDialog(pendingOrder);
    await vi.waitFor(() =>
      expect(store.updateOrdersStatus).toHaveBeenCalledOnce(),
    );
    expect(store.updateOrdersStatus).toHaveBeenCalledWith({
      orderIds: [pendingOrder.id],
      status: 'CANCELED',
      cancelReason: 'console.orders.cancelFromDetail',
    });

    dialogOpen.mockClear();
    component.switchTab('PAID');
    component.openOrderDetailDialog(pendingOrder);
    expect(dialogOpen).not.toHaveBeenCalled();
  });
});
