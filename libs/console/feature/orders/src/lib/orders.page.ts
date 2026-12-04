import { Component, computed, inject, signal } from '@angular/core';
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
import { OrderStore } from '@lib/console-data-access';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import { Id, Order, OrderStatus, ViewLayout } from '@lib/shared-domain';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
} from '@lib/shared-ui';

import {
  OrderDetailAction,
  OrderDetailDialog,
  OrderDetailDialogData,
} from './order-detail-dialog/order-detail-dialog';
import { OrdersGrid } from './orders-grid/orders-grid';
import {
  ActiveOrderSort,
  DateFilterMode,
  formatDateDisplay,
  getDisplayOrderId,
  getTodayString,
  getYesterdayString,
  localDateKey,
  OrderTabCounts,
} from './orders-helpers';
import { OrdersTable } from './orders-table/orders-table';
import { OrdersToolbar } from './orders-toolbar/orders-toolbar';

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
  readonly bp = inject(BreakpointService);
  readonly i18n = inject(LocalizationService);
  readonly transitions = inject(RouteTransitionService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotificationService);

  readonly viewLayout = signal<ViewLayout>('grid');
  readonly tabOptions: TabOptions = [
    { label: 'GRID', value: 'grid', icon: 'grid_view' },
    { label: 'COMPACT', value: 'compact', icon: 'table_rows' },
  ];

  readonly selectedOrderIds = signal<Id[]>([]);
  readonly selectedStatus = signal<OrderStatus>('PENDING');
  readonly dateFilterMode = signal<DateFilterMode>('today');
  readonly selectedDate = signal<string>(getTodayString());
  readonly activeOrderSort = signal<ActiveOrderSort>('time-desc');
  readonly pageSizeOptions = [10, 25, 50, 100];
  readonly pageSize = signal(100);
  readonly pageIndex = signal(0);
  readonly tabAnimationIndex = signal(0);

  readonly selectedDateAsDate = computed(() => {
    const [year, month, day] = this.selectedDate().split('-').map(Number);
    return new Date(year, month - 1, day);
  });

  readonly dateFilteredOrders = computed(() => {
    const list = this.store.items();
    const mode = this.dateFilterMode();
    const todayStr = getTodayString();
    const yesterdayStr = getYesterdayString();
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    if (mode === 'today') {
      return list.filter(
        (order) => localDateKey(new Date(order.createdAt)) === todayStr,
      );
    }
    if (mode === 'yesterday') {
      return list.filter(
        (order) => localDateKey(new Date(order.createdAt)) === yesterdayStr,
      );
    }
    if (mode === 'last_week') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      sevenDaysAgo.setHours(0, 0, 0, 0);
      return list.filter((order) => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= sevenDaysAgo && orderDate <= todayEnd;
      });
    }
    if (mode === 'last_month') {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      thirtyDaysAgo.setHours(0, 0, 0, 0);
      return list.filter((order) => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= thirtyDaysAgo && orderDate <= todayEnd;
      });
    }

    const customDate = this.selectedDate();
    return list.filter(
      (order) => localDateKey(new Date(order.createdAt)) === customDate,
    );
  });

  readonly activeOrders = computed<Order[]>(() => {
    const sort = this.activeOrderSort();
    return [
      ...this.dateFilteredOrders().filter((o) => o.status === 'PENDING'),
    ].sort((a, b) => {
      if (sort === 'status') {
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      }
      const timeOrder = Date.parse(a.createdAt) - Date.parse(b.createdAt);
      return sort === 'time-asc' ? timeOrder : -timeOrder;
    });
  });

  readonly completedOrders = computed(() =>
    this.dateFilteredOrders().filter((o) => o.status === 'PAID'),
  );

  readonly canceledOrders = computed(() =>
    this.dateFilteredOrders().filter((o) => o.status === 'CANCELED'),
  );

  readonly counts = computed<OrderTabCounts>(() => ({
    active: this.activeOrders().length,
    completed: this.completedOrders().length,
    canceled: this.canceledOrders().length,
  }));

  readonly currentOrders = computed(() => {
    switch (this.selectedStatus()) {
      case 'PENDING':
        return this.activeOrders();
      case 'PAID':
        return this.completedOrders();
      case 'CANCELED':
        return this.canceledOrders();
    }
  });

  readonly currentTotalSum = computed(() =>
    this.currentOrders().reduce((sum, o) => sum + o.total, 0),
  );

  readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.currentOrders().length / this.pageSize())),
  );

  readonly currentPageIndex = computed(() =>
    Math.min(this.pageIndex(), this.pageCount() - 1),
  );

  readonly paginatedOrders = computed(() => {
    const start = this.currentPageIndex() * this.pageSize();
    return this.currentOrders().slice(start, start + this.pageSize());
  });

  readonly resultRange = computed(() => {
    const total = this.currentOrders().length;
    const start = total ? this.currentPageIndex() * this.pageSize() + 1 : 0;
    return {
      start,
      end: Math.min(start + this.pageSize() - 1, total),
      total,
    };
  });

  readonly selectedCurrentOrders = computed(() => {
    const selected = this.selectedOrderIds();
    return this.currentOrders().filter((order) =>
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
        return 'Last week';
      case 'last_month':
        return 'Last month';
      case 'custom':
        return formatDateDisplay(this.selectedDate(), this.i18n.locale());
    }
  });

  constructor() {
    this.store.patchQuery({
      search: '',
      pageIndex: this.pageIndex(),
      pageSize: this.pageSize(),
    });
  }

  toggleLayout(): void {
    this.transitions.run(() =>
      this.viewLayout.update((x) => (x === 'compact' ? 'grid' : 'compact')),
    );
  }

  refreshOrders(): void {
    this.store.reloadItems();
    this.tabAnimationIndex.update((i) => i + 1);
    this.notify.info('Refreshing order queue...');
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
    });
  }

  onSpecificDatePicked(date: Date): void {
    this.clearSelection();
    this.pageIndex.set(0);
    const newDateStr = localDateKey(date);
    this.selectedDate.set(newDateStr);
    this.dateFilterMode.set('custom');
    this.tabAnimationIndex.update((i) => i + 1);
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
  }

  setActiveOrderSort(sort: ActiveOrderSort): void {
    this.activeOrderSort.set(sort);
    this.pageIndex.set(0);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.store.patchQuery(event);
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
    });

    ref.afterClosed().subscribe((action) => {
      if (!action) return;
      const shortId = getDisplayOrderId(order.id);
      if (action === 'confirm') {
        this.notify.success(`Order #${shortId} marked for payment confirmation.`);
      } else if (action === 'cancel') {
        this.notify.warning(`Order #${shortId} cancellation queued.`);
      } else if (action === 'print') {
        this.notify.info(`Printing receipt for #${shortId}...`);
      }
    });
  }

  bulkConfirmSelected(): void {
    const count = this.pendingSelectedOrders().length;
    if (!count) return;
    this.notify.success(`Confirmed ${count} pending order(s).`);
    this.clearSelection();
  }

  bulkCancelSelected(): void {
    const count = this.cancelableSelectedOrders().length;
    if (!count) return;
    this.notify.warning(`Canceled ${count} pending order(s).`);
    this.clearSelection();
  }

  bulkPrintSelected(): void {
    const count = this.printableSelectedOrders().length;
    if (!count) return;
    this.notify.info(`Printing ${count} receipt(s)...`);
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
  }
}
