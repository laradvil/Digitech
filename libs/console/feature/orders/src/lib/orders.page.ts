import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
  ViewContainerRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Router } from '@angular/router';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
  RouteTransitionService,
} from '@lib/console-core';
import {
  AuthRepo,
  OrderStore,
  PosAccessForDirective,
  RoleAccessService,
} from '@lib/console-data-access';
import {
  CONSOLE_BASE_URL,
  type Id,
  type Order,
  type OrderQuery,
  type OrderStatus,
} from '@lib/console-domain';
import type {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import { SimpleTabs, type TabOptions } from '@lib/console-ui-simple-tabs';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
  ShellLoaderService,
  type ViewLayout,
} from '@lib/shared-ui-common';
import { firstValueFrom } from 'rxjs';

import type {
  OrderDetailDialog,
  OrderDetailDialogAction,
  OrderDetailDialogData,
} from './order-detail-dialog/order-detail-dialog';
import { OrdersGrid } from './orders-grid/orders-grid';
import {
  computeOrderDateRange,
  formatDateDisplay,
  getDisplayOrderId,
  getTodayString,
  getYesterdayString,
  localDateKey,
} from './orders-helpers';
import { OrdersTable } from './orders-table/orders-table';
import { OrdersToolbar } from './orders-toolbar/orders-toolbar';
import type {
  OrdersToolbarTabActiveSort,
  OrdersToolbarTabCounts,
  OrderToolbarTabDateFilter,
} from './orders-toolbar/orders-toolbar.interface';

@Component({
  selector: 'pos-console-feature-orders',
  templateUrl: './orders.page.html',
  styleUrl: './orders.page.css',
  imports: [
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatIcon,
    MatPaginatorModule,
    OrdersGrid,
    OrdersTable,
    OrdersToolbar,
    PageHeader,
    PosAccessForDirective,
    PosCyberSurfaceDirective,
    SimpleTabs,
  ],
})
export class OrdersPage {
  readonly store = inject(OrderStore);
  readonly auth = inject(AuthRepo);
  readonly access = inject(RoleAccessService);
  readonly canReadOrders = computed(() => this.access.can('orders:read'));
  readonly canFilterAnyDate = computed(() =>
    this.access.can('orders:filter-any-date'),
  );
  readonly todayOnly = computed(
    () => this.canReadOrders() && !this.canFilterAnyDate(),
  );
  readonly canModifyOrders = computed(() => this.access.can('orders:write'));
  readonly isReadOnly = computed(() => !this.canModifyOrders());
  readonly canCreateOrders = this.canModifyOrders;
  readonly bp = inject(BreakpointService);
  readonly i18n = inject(LocalizationService);
  readonly transitions = inject(RouteTransitionService);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly shellLoader = inject(ShellLoaderService);
  private readonly destroyRef = inject(DestroyRef);

  readonly viewLayout = signal<ViewLayout>('grid');
  readonly tabOptions: TabOptions<ViewLayout> = [
    {
      label: this.i18n.t('console.common.grid'),
      value: 'grid',
      icon: 'grid_view',
    },
    {
      label: this.i18n.t('console.common.compact'),
      value: 'compact',
      icon: 'table_rows',
    },
  ];

  readonly selectedOrderIds = signal<Id[]>([]);
  readonly selectedStatus = signal<OrderStatus>('PENDING');
  readonly dateFilterMode = signal<OrderToolbarTabDateFilter>('today');
  readonly selectedDate = signal<string>(getTodayString());
  readonly activeOrderSort = signal<OrdersToolbarTabActiveSort>('time-desc');
  readonly pageSizeOptions = [10, 25, 50, 100];
  readonly pageSize = signal(10);
  readonly pageIndex = signal(0);
  readonly tabAnimationIndex = signal(0);
  readonly manualRefresh = signal(false);

  readonly selectedDateAsDate = computed(() => {
    const [year, month, day] = this.selectedDate().split('-').map(Number);
    return new Date(year, month - 1, day);
  });

  readonly counts = computed<OrdersToolbarTabCounts>(() => {
    const stats = this.store.stats();
    return {
      active: stats.active,
      completed: stats.completed,
      canceled: stats.canceled,
    };
  });

  readonly currentTotalSum = computed(() => this.store.stats().totalVolume);

  readonly paginatedOrders = this.store.items;

  readonly queueLoading = computed(
    () =>
      this.store.resource.isLoading() || this.store.statsResource.isLoading(),
  );

  readonly queueFailed = computed(
    () =>
      !this.queueLoading() &&
      (Boolean(this.store.resource.error()) ||
        Boolean(this.store.statsResource.error())),
  );

  readonly ghostLoading = computed(
    () =>
      this.manualRefresh() ||
      (this.store.resource.isLoading() && !this.store.resource.hasValue()),
  );

  readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.store.total() / this.pageSize())),
  );

  readonly currentPageIndex = computed(() =>
    Math.min(this.pageIndex(), this.pageCount() - 1),
  );

  readonly selectedCurrentOrders = computed(() => {
    const selected = this.selectedOrderIds();
    return this.paginatedOrders().filter((order) =>
      selected.some((x) => x === order.id),
    );
  });

  readonly pendingSelectedOrders = computed(() =>
    this.selectedCurrentOrders().filter((order) => order.status === 'PENDING'),
  );

  readonly cancelableSelectedOrders = computed(() =>
    this.selectedCurrentOrders().filter((order) => order.status === 'PENDING'),
  );

  readonly printableSelectedOrders = computed(() =>
    this.selectedCurrentOrders().filter((order) => order.status === 'PAID'),
  );

  readonly displayDateLabel = computed(() => {
    if (this.todayOnly()) {
      return formatDateDisplay(getTodayString(), this.i18n.locale());
    }
    const mode = this.dateFilterMode();
    switch (mode) {
      case 'today':
        return formatDateDisplay(getTodayString(), this.i18n.locale());
      case 'yesterday':
        return formatDateDisplay(getYesterdayString(), this.i18n.locale());
      case 'last_week':
        return this.i18n.t('console.orders.lastWeek');
      case 'last_month':
        return this.i18n.t('console.orders.lastMonth');
      case 'custom':
        return formatDateDisplay(this.selectedDate(), this.i18n.locale());
    }
  });

  constructor() {
    this.syncStoreQuery();
    let previousRole = this.access.role();
    effect(() => {
      const currentRole = this.access.role();
      if (currentRole === previousRole) return;
      previousRole = currentRole;

      this.clearSelection();
      this.pageIndex.set(0);
      if (this.todayOnly()) {
        this.dateFilterMode.set('today');
        this.selectedDate.set(getTodayString());
      }
      untracked(() => this.syncStoreQuery());
    });
    effect(() => {
      if (this.queueLoading()) {
        this.shellLoader.openTopLine(
          this.i18n.t('console.orders.refreshing'),
          this.i18n.t('console.orders.loading'),
        );
      } else {
        this.shellLoader.closeTopLine();
        this.manualRefresh.set(false);
      }
    });
    this.destroyRef.onDestroy(() => this.shellLoader.closeTopLine());
  }

  toggleLayout(): void {
    // this.transitions.run(() => {
    this.viewLayout.update((x) => (x === 'compact' ? 'grid' : 'compact'));
    // });
  }

  refreshOrders(): void {
    if (this.queueLoading()) return;
    this.manualRefresh.set(true);
    this.store.reloadAll();
    this.tabAnimationIndex.update((i) => i + 1);
  }

  async openNewOrder(): Promise<void> {
    if (!this.canCreateOrders()) return;
    try {
      const navigated = await this.router.navigate([
        `${CONSOLE_BASE_URL}/orders/new`,
      ]);
      if (!navigated) {
        this.notify.error(
          new Error(this.i18n.t('console.orders.newOrderNavigationFailed')),
        );
      }
    } catch (error) {
      this.notify.error(error);
    }
  }

  clearSelection(): void {
    this.selectedOrderIds.set([]);
  }

  switchTab(tab: OrderStatus): void {
    if (this.selectedStatus() === tab) return;
    // this.transitions.run(() => {
    this.clearSelection();
    this.selectedStatus.set(tab);
    this.pageIndex.set(0);
    this.syncStoreQuery();
    // });
  }

  onSpecificDatePicked(date: Date): void {
    if (this.todayOnly()) return;
    this.clearSelection();
    this.pageIndex.set(0);
    const newDateStr = localDateKey(date);
    this.selectedDate.set(newDateStr);
    this.dateFilterMode.set('custom');
    this.tabAnimationIndex.update((i) => i + 1);
    this.syncStoreQuery();
  }

  previousDay(): void {
    this.shiftDay(-1);
  }

  nextDay(): void {
    this.shiftDay(1);
  }

  setDateRangeMode(mode: OrderToolbarTabDateFilter): void {
    if (this.todayOnly() && mode !== 'today') return;
    this.clearSelection();
    this.pageIndex.set(0);
    this.dateFilterMode.set(mode);
    if (mode === 'today') {
      this.selectedDate.set(getTodayString());
    } else if (mode === 'yesterday') {
      this.selectedDate.set(getYesterdayString());
    }
    this.tabAnimationIndex.update((i) => i + 1);
    this.syncStoreQuery();
  }

  setActiveOrderSort(sort: OrdersToolbarTabActiveSort): void {
    this.activeOrderSort.set(sort);
    this.pageIndex.set(0);
    this.syncStoreQuery();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.clearSelection();
    this.syncStoreQuery();
  }

  async openOrderDetailDialog(order: Order) {
    if (order.status !== this.selectedStatus()) return;
    const { OrderDetailDialog: Dialog } =
      await import('./order-detail-dialog/order-detail-dialog');
    const ref = this.dialog.open<
      OrderDetailDialog,
      OrderDetailDialogData,
      OrderDetailDialogAction | null
    >(Dialog, {
      width: '540px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      data: { order, readOnly: this.isReadOnly() },
      viewContainerRef: this.viewContainerRef,
    });

    ref.afterClosed().subscribe((action) => {
      if (!action || this.isReadOnly()) return;
      const shortId = getDisplayOrderId(order.id);
      if (action === 'pay' && order.status === 'PENDING') {
        void this.openPaymentDialog(order);
      } else if (action === 'cancel' && order.status === 'PENDING') {
        void this.applyCancellation(
          [order.id],
          this.i18n.t('console.orders.orderCancelled', { id: shortId }),
          this.i18n.t('console.orders.cancelFromDetail'),
        );
      } else if (action === 'print' && order.status === 'PAID') {
        this.notify.info(`Printing receipt for #${shortId}...`);
      }
    });
  }

  async bulkConfirmSelected(): Promise<void> {
    if (this.isReadOnly()) return;
    if (this.selectedStatus() !== 'PENDING') return;
    const ids = this.pendingSelectedOrders().map((o) => o.id);
    if (!ids.length) return;
    try {
      const completions = await this.store.completeCashPayments(ids);
      this.notify.success(
        this.i18n.tPlural('console.orders.cashConfirmed', completions.length),
      );
      this.clearSelection();
    } catch (error) {
      this.notify.error(error);
    }
  }

  async bulkCancelSelected(): Promise<void> {
    if (this.isReadOnly()) return;
    if (this.selectedStatus() !== 'PENDING') return;
    const ids = this.cancelableSelectedOrders().map((o) => o.id);
    if (!ids.length) return;
    const canceled = await this.applyCancellation(
      ids,
      this.i18n.tPlural('console.orders.ordersCancelled', ids.length),
      this.i18n.t('console.orders.bulkCancelReason'),
    );
    if (canceled) this.clearSelection();
  }

  bulkPrintSelected(): void {
    if (this.isReadOnly()) return;
    const count = this.printableSelectedOrders().length;
    if (!count) return;
    this.notify.info(
      this.i18n.tPlural('console.orders.receiptPrintCount', count),
    );
    this.clearSelection();
  }

  toggleOrderSelection(orderId: Id): void {
    if (this.isReadOnly()) return;
    this.selectedOrderIds.update((ids) =>
      ids.some((x) => x === orderId)
        ? ids.filter((x) => x !== orderId)
        : [...ids, orderId],
    );
  }

  toggleAllCurrentOrders(checked: boolean): void {
    if (this.isReadOnly()) return;
    this.selectedOrderIds.set(
      checked ? this.paginatedOrders().map((x) => x.id) : [],
    );
  }

  onTableRowClick(order: Order): void {
    if (this.selectedCurrentOrders().length > 0) {
      this.toggleOrderSelection(order.id);
      return;
    }
    this.openOrderDetailDialog(order);
  }

  private async applyCancellation(
    orderIds: Id[],
    successMessage: string,
    cancelReason: string,
  ): Promise<boolean> {
    if (
      this.isReadOnly() ||
      this.selectedStatus() !== 'PENDING' ||
      !orderIds.length
    ) {
      return false;
    }

    try {
      const { ConfirmationDialog } =
        await import('@lib/console-ui-confirmation-dialog');
      const isBatch = orderIds.length > 1;
      const firstOrderId = orderIds[0];
      const orderLabel =
        isBatch || !firstOrderId
          ? this.i18n.tPlural(
              'console.orders.pendingOrderCount',
              orderIds.length,
            )
          : this.i18n.t('console.orders.orderNumber', {
              id: getDisplayOrderId(firstOrderId ?? ''),
            });
      const data: ConfirmDialogData = {
        title: this.i18n.t(
          isBatch
            ? 'console.orders.cancelSelectedTitle'
            : 'console.orders.cancelSingleTitle',
        ),
        subtitle: this.i18n.t('console.orders.cancelConfirmationSubtitle'),
        message: this.i18n.t('console.orders.cancelConfirmationMessage', {
          order: orderLabel,
        }),
        confirmText: this.i18n.t(
          isBatch
            ? 'console.orders.cancelOrders'
            : 'console.orders.cancelOrder',
        ),
        cancelText: this.i18n.t(
          isBatch ? 'console.orders.keepOrders' : 'console.orders.keepOrder',
        ),
        icon: 'warning',
        tone: 'danger',
      };
      const confirmationRef = this.dialog.open<
        ConfirmationDialog,
        ConfirmDialogData,
        boolean
      >(ConfirmationDialog, {
        width: '480px',
        maxWidth: '96vw',
        panelClass: 'pos-cyber-dialog',
        backdropClass: 'pos-dialog-backdrop-blur',
        data,
        viewContainerRef: this.viewContainerRef,
      });
      if ((await firstValueFrom(confirmationRef.afterClosed())) !== true) {
        return false;
      }

      await this.store.updateOrdersStatus({
        orderIds,
        status: 'CANCELED',
        cancelReason,
      });
      this.notify.warning(successMessage);
      return true;
    } catch (e) {
      this.notify.error(e);
      return false;
    }
  }

  private async openPaymentDialog(order: Order): Promise<void> {
    if (this.isReadOnly()) return;
    if (this.selectedStatus() !== 'PENDING' || order.status !== 'PENDING') {
      return;
    }
    const { OrderPaymentDialog } =
      await import('./order-payment-dialog/order-payment-dialog');
    this.dialog.open(OrderPaymentDialog, {
      width: '560px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      disableClose: true,
      data: order,
      viewContainerRef: this.viewContainerRef,
    });
  }

  private syncStoreQuery(overrides: Partial<OrderQuery> = {}): void {
    const dateFilterMode = this.todayOnly() ? 'today' : this.dateFilterMode();
    const selectedDate = this.todayOnly()
      ? getTodayString()
      : this.selectedDate();
    const { dateFrom, dateTo } = computeOrderDateRange(
      dateFilterMode,
      selectedDate,
    );
    this.store.patchQuery({
      status: this.selectedStatus(),
      dateFrom,
      dateTo,
      sort: this.activeOrderSort(),
      pageIndex: this.pageIndex(),
      pageSize: this.pageSize(),
      ...overrides,
    });
  }

  private shiftDay(delta: number): void {
    if (this.todayOnly()) return;
    this.clearSelection();
    this.pageIndex.set(0);
    let baseDate = this.selectedDate();
    if (this.dateFilterMode() === 'today') {
      baseDate = getTodayString();
    } else if (this.dateFilterMode() === 'yesterday') {
      baseDate = getYesterdayString();
    }
    const [year, month, day] = baseDate.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    d.setDate(d.getDate() + delta);
    const newDateStr = localDateKey(d);
    this.selectedDate.set(newDateStr);

    if (newDateStr === getTodayString()) {
      this.dateFilterMode.set('today');
    } else if (newDateStr === getYesterdayString()) {
      this.dateFilterMode.set('yesterday');
    } else {
      this.dateFilterMode.set('custom');
    }
    this.tabAnimationIndex.update((i) => i + 1);
    this.syncStoreQuery();
  }
}
