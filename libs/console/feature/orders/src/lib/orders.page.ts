import {
  Component,
  computed,
  inject,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
  RouteTransitionService,
} from '@lib/console-core';
import { AuthRepo, OrderStore } from '@lib/console-data-access';
import type {
  ActiveOrderSort,
  DateFilterMode,
  OrderDetailAction,
  OrderDetailDialogData,
  OrderTabCounts,
} from '@lib/console-domain';
import type {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import {
  Id,
  Order,
  OrderQuery,
  OrderStatus,
  ViewLayout,
} from '@lib/shared-domain';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
} from '@lib/shared-ui';
import { firstValueFrom } from 'rxjs';

import { OrderDetailDialog } from './order-detail-dialog/order-detail-dialog';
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
  NewOrderDialog as NewOrderDialogComponent,
  NewOrderDialogResult,
} from './new-order-dialog/new-order-dialog';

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
    PosCyberSurfaceDirective,
    SimpleTabs,
  ],
})
export class OrdersPage {
  readonly store = inject(OrderStore);
  readonly auth = inject(AuthRepo);
  readonly bp = inject(BreakpointService);
  readonly i18n = inject(LocalizationService);
  readonly transitions = inject(RouteTransitionService);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);

  readonly viewLayout = signal<ViewLayout>('grid');
  readonly tabOptions: TabOptions = [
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
  readonly dateFilterMode = signal<DateFilterMode>('today');
  readonly selectedDate = signal<string>(getTodayString());
  readonly activeOrderSort = signal<ActiveOrderSort>('time-desc');
  readonly pageSizeOptions = [10, 25, 50, 100];
  readonly pageSize = signal(10);
  readonly pageIndex = signal(0);
  readonly tabAnimationIndex = signal(0);

  readonly selectedDateAsDate = computed(() => {
    const [year, month, day] = this.selectedDate().split('-').map(Number);
    return new Date(year, month - 1, day);
  });

  readonly counts = computed<OrderTabCounts>(() => {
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
      this.store.resource.isLoading() ||
      this.store.statsResource.isLoading(),
  );
  readonly queueFailed = computed(
    () =>
      !this.queueLoading() &&
      (Boolean(this.store.resource.error()) ||
        Boolean(this.store.statsResource.error())),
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
  }

  toggleLayout(): void {
    this.transitions.run(() => {
      this.viewLayout.update((x) => (x === 'compact' ? 'grid' : 'compact'));
    });
  }

  refreshOrders(): void {
    if (this.queueLoading()) return;
    this.store.reloadAll();
    this.tabAnimationIndex.update((i) => i + 1);
  }

  async openNewOrder(): Promise<void> {
    const { NewOrderDialog } =
      await import('./new-order-dialog/new-order-dialog');
    const ref = this.dialog.open<
      NewOrderDialogComponent,
      undefined,
      NewOrderDialogResult | null
    >(NewOrderDialog, {
      width: this.bp.sm() ? 'min(1200px, 96vw)' : '100vw',
      height: this.bp.sm() ? 'min(920px, 94dvh)' : '100dvh',
      maxWidth: this.bp.sm() ? '96vw' : '100vw',
      maxHeight: this.bp.sm() ? '94dvh' : '100dvh',
      panelClass: ['pos-cyber-dialog', 'pos-new-order-dialog'],
      backdropClass: 'pos-dialog-backdrop-blur',
      ariaLabel: this.i18n.t('console.orders.newOrder'),
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      disableClose: true,
      viewContainerRef: this.viewContainerRef,
    });

    ref.afterClosed().subscribe((result) => {
      if (!result) return;
      this.showPendingOrderQueue();
      if (result.checkout) {
        void this.openPaymentDialog(result.order);
      } else {
        this.notify.success(this.i18n.t('console.orders.pendingSaved'));
      }
    });
  }

  clearSelection(): void {
    this.selectedOrderIds.set([]);
  }

  switchTab(tab: OrderStatus): void {
    if (this.selectedStatus() === tab) return;
    this.transitions.run(() => {
      this.clearSelection();
      this.selectedStatus.set(tab);
      this.pageIndex.set(0);
      this.syncStoreQuery();
    });
  }

  onSpecificDatePicked(date: Date): void {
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

  setDateRangeMode(mode: DateFilterMode): void {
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

  setActiveOrderSort(sort: ActiveOrderSort): void {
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

  openOrderDetailDialog(order: Order): void {
    const ref = this.dialog.open<
      OrderDetailDialog,
      OrderDetailDialogData,
      OrderDetailAction | null
    >(OrderDetailDialog, {
      width: '540px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      data: { order },
      viewContainerRef: this.viewContainerRef,
    });

    ref.afterClosed().subscribe((action) => {
      if (!action) return;
      const shortId = getDisplayOrderId(order.id);
      if (action === 'pay') {
        void this.openPaymentDialog(order);
      } else if (action === 'cancel') {
        void this.applyCancellation(
          [order.id],
          this.i18n.t('console.orders.orderCancelled', { id: shortId }),
          this.i18n.t('console.orders.cancelFromDetail'),
        );
      } else if (action === 'print') {
        this.notify.info(`Printing receipt for #${shortId}...`);
      }
    });
  }

  async bulkConfirmSelected(): Promise<void> {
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
    const count = this.printableSelectedOrders().length;
    if (!count) return;
    this.notify.info(
      this.i18n.tPlural('console.orders.receiptPrintCount', count),
    );
    this.clearSelection();
  }

  toggleOrderSelection(orderId: Id): void {
    this.selectedOrderIds.update((ids) =>
      ids.some((x) => x === orderId)
        ? ids.filter((x) => x !== orderId)
        : [...ids, orderId],
    );
  }

  toggleAllCurrentOrders(checked: boolean): void {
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
    if (!orderIds.length) return false;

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

  private showPendingOrderQueue(): void {
    this.transitions.run(() => {
      this.clearSelection();
      this.selectedStatus.set('PENDING');
      this.dateFilterMode.set('today');
      this.selectedDate.set(getTodayString());
      this.activeOrderSort.set('time-desc');
      this.pageIndex.set(0);
      this.tabAnimationIndex.update((i) => i + 1);
      this.syncStoreQuery();
    });
  }

  private syncStoreQuery(overrides: Partial<OrderQuery> = {}): void {
    const { dateFrom, dateTo } = computeOrderDateRange(
      this.dateFilterMode(),
      this.selectedDate(),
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
