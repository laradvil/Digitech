import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRipple } from '@angular/material/core';
import {
  MatDatepickerInputEvent,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import {
  BreakpointService,
  PosCurrencyPipe,
  RouteTransitionService,
} from '@lib/console-core';
import { OrderStore } from '@lib/console-data-access';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import { Id, Order, OrderStatus, ViewLayout } from '@lib/shared-domain';

type ActiveOrderSort = 'time-desc' | 'time-asc' | 'status';
type DateFilterMode =
  | 'today'
  | 'yesterday'
  | 'last_week'
  | 'last_month'
  | 'custom';

function getTodayString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateDisplay(isoDateString: string, locale = 'en-US'): string {
  if (!isoDateString) return '';
  const [year, month, day] = isoDateString.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

@Component({
  selector: 'pos-console-feature-orders',
  templateUrl: './orders.page.html',
  styleUrl: './orders.page.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDatepickerModule,
    SimpleTabs,
    PosCurrencyPipe,
    MatTableModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    MatSelectModule,
    MatSnackBarModule,
    MatDatepickerModule,
    MatRipple,
    DatePipe,
  ],
})
export class OrdersPage {
  readonly bp = inject(BreakpointService);
  readonly store = inject(OrderStore);
  readonly transitions = inject(RouteTransitionService);
  readonly viewLayout = signal<ViewLayout>('grid');
  readonly tabOptions: TabOptions = [
    { label: 'GRID', value: 'grid', icon: 'grid_view' },
    { label: 'COMPACT', value: 'compact', icon: 'table_rows' },
  ];

  // readonly selectedOrderIds = signal<Set<Id>>(new Set());
  readonly selectedOrderIds = signal<Id[]>([]);
  readonly selectedStatus = signal<OrderStatus>('PENDING');
  readonly dateFilterMode = signal<DateFilterMode>('today');
  readonly selectedDate = signal<string>(getTodayString());
  readonly activeOrderSort = signal<ActiveOrderSort>('time-desc');
  readonly pageSizeOptions = [10, 25, 50, 100];
  readonly pageSize = signal(100);
  readonly pageIndex = signal(0);

  // Animation and loader state
  readonly tabAnimationIndex = signal<number>(0);

  readonly displayedColumns = [
    'select',
    'orderId',
    'customerName',
    'items',
    'status',
    'createdAt',
    'total',
  ];

  readonly selectedDateAsDate = computed(() => {
    const [year, month, day] = this.selectedDate().split('-').map(Number);
    return new Date(year, month - 1, day);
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

  readonly activeOrderSortLabel = computed(() => {
    switch (this.activeOrderSort()) {
      case 'status':
        return 'Status (Pending first)';
      case 'time-asc':
        return 'Oldest first';
      default:
        return 'Newest first';
    }
  });

  // Summary revenue for currently visible list
  readonly currentTotalSum = computed(() =>
    this.currentOrders().reduce((sum, o) => sum + o.total, 0),
  );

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

  readonly allPageOrdersSelected = computed(
    () =>
      this.paginatedOrders().length > 0 &&
      this.paginatedOrders().every((order) =>
        this.selectedOrderIds().some((x) => x === order.id),
      ),
  );

  readonly somePageOrdersSelected = computed(
    () =>
      this.paginatedOrders().some((order) =>
        this.selectedOrderIds().some((x) => x === order.id),
      ) && !this.allPageOrdersSelected(),
  );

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
    // 'custom' mode
    const customDate = this.selectedDate();
    return list.filter(
      (order) => localDateKey(new Date(order.createdAt)) === customDate,
    );
  });

  readonly completedOrders = computed(() =>
    this.dateFilteredOrders().filter((o) => o.status === 'PAID'),
  );

  protected readonly canceledOrders = computed(() =>
    this.dateFilteredOrders().filter((o) => o.status === 'CANCELED'),
  );

  // Tab counters (scoped to the currently selected date)
  protected readonly counts = computed(() => ({
    active: this.activeOrders().length,
    completed: this.completedOrders().length,
    canceled: this.canceledOrders().length,
  }));

  // Orders matching current active tab
  protected readonly currentOrders = computed(() => {
    switch (this.selectedStatus()) {
      case 'PENDING':
        return this.activeOrders();
      case 'PAID':
        return this.completedOrders();
      case 'CANCELED':
        return this.canceledOrders();
    }
  });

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

  readonly displayDateLabel = computed(() => {
    const mode = this.dateFilterMode();
    switch (mode) {
      case 'today':
        return formatDateDisplay(getTodayString());
      case 'yesterday':
        return formatDateDisplay(getYesterdayString());
      case 'last_week':
        return 'Last week';
      case 'last_month':
        return 'Last month';
      case 'custom':
        return formatDateDisplay(this.selectedDate());
    }
  });

  toggleLayout(): void {
    this.transitions.run(() =>
      this.viewLayout.update((x) => {
        return x === 'compact' ? 'grid' : 'compact';
      }),
    );
  }

  refreshOrders(): void {
    // TODO:
  }

  private clearSelection() {
    this.selectedOrderIds.set([]);
  }

  switchTab(tab: OrderStatus): void {
    if (this.selectedStatus() === tab) return;
    this.transitions.run(() => {
      this.clearSelection();
      this.selectedStatus.set(tab);
      this.pageIndex.set(0);
      // this.tabAnimationIndex.update((i) => i + 1);
    });
  }

  onSpecificDatePicked(event: MatDatepickerInputEvent<Date>): void {
    if (event.value) {
      this.clearSelection();
      this.pageIndex.set(0);
      const d = event.value;
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const newDateStr = `${year}-${month}-${day}`;
      this.selectedDate.set(newDateStr);
      this.dateFilterMode.set('custom');
      const date = formatDateDisplay(newDateStr);
      this.simulateDataRetrieval(
        'Loading orders',
        `Retrieving orders by date ${date}`,
      );
    }
  }

  previousDay(): void {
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
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dt = String(d.getDate()).padStart(2, '0');
    const newDateStr = `${y}-${m}-${dt}`;
    this.selectedDate.set(newDateStr);
    if (newDateStr === getYesterdayString()) {
      this.dateFilterMode.set('yesterday');
    } else {
      this.dateFilterMode.set('custom');
    }
    this.simulateDataRetrieval(
      'Loading orders',
      `Retrieving orders by date ${newDateStr}`,
    );
  }

  nextDay(): void {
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
    d.setDate(d.getDate() + 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dt = String(d.getDate()).padStart(2, '0');
    const newDateStr = `${y}-${m}-${dt}`;
    this.selectedDate.set(newDateStr);
    if (newDateStr === getTodayString()) {
      this.dateFilterMode.set('today');
    } else if (newDateStr === getYesterdayString()) {
      this.dateFilterMode.set('yesterday');
    } else {
      this.dateFilterMode.set('custom');
    }
    this.simulateDataRetrieval(
      'Loading orders',
      `Retrieving orders by date ${newDateStr}`,
    );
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
    this.simulateDataRetrieval(
      'Loading orders',
      `Retrieving orders by ${this.displayDateLabel()}`,
    );
  }

  setActiveOrderSort(sort: ActiveOrderSort): void {
    this.activeOrderSort.set(sort);
    this.pageIndex.set(0);
  }

  // Formatting helpers
  getStatusClasses(status: OrderStatus): string {
    switch (status) {
      case 'PAID':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
      case 'PENDING':
        // return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
        return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30';
      case 'CANCELED':
        return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
    }
  }

  getStatusIcon(status: OrderStatus): string {
    switch (status) {
      case 'PAID':
        return 'check_circle';
      case 'PENDING':
        return 'hourglass_top';
      case 'CANCELED':
        return 'cancel';
    }
  }

  getDisplayOrderId(orderId: string): string {
    return orderId.length > 12 ? `${orderId.slice(0, 8)}…` : orderId;
  }

  getCashierName(cashierId: string): string {
    const map: Record<string, string> = {
      'cashier-001': 'Dewi',
      'cashier-002': 'Bambang',
    };
    return map[cashierId] ?? cashierId;
  }

  hasNotes(order: Order): boolean {
    return order.items.some((item) => !!item.note);
  }

  getFirstNote(order: Order): string {
    const itemWithNote = order.items.find((item) => !!item.note);
    return itemWithNote?.note
      ? `"${itemWithNote.note}" (${itemWithNote.name})`
      : '';
  }

  openOrderDetailDialog(order: Order): void {
    console.log('// TODO:', order);
  }

  bulkConfirmSelected() {
    console.log('// TODO:', 'confirm bulk');
  }

  bulkCancelSelected() {
    console.log('// TODO:', 'cancel bulk');
  }

  bulkPrintSelected(): void {
    const orders = this.printableSelectedOrders();
    if (!orders.length) return;
    for (const order of orders) {
      console.log(`Printing receipt for order: ${order.id}`);
    }
    this.clearSelection();
  }

  isOrderSelected(id: string) {
    return this.selectedOrderIds().some((x) => x === id);
  }

  toggleOrderSelection(orderId: string): void {
    this.selectedOrderIds.update((ids) => {
      if (ids.some((x) => x === orderId)) {
        return ids.filter((x) => x !== orderId);
      } else {
        return [...ids, orderId];
      }
    });
  }

  toggleAllCurrentOrders(checked: boolean): void {
    if (!checked) {
      this.selectedOrderIds.set([]);
    } else {
      const ids = this.paginatedOrders().map((x) => x.id);
      this.selectedOrderIds.set(ids);
    }
  }

  onTableRowClick(order: Order): void {
    if (this.selectedCurrentOrders().length > 0) {
      this.toggleOrderSelection(order.id);
      return;
    }
    this.openOrderDetailDialog(order);
  }

  private simulateDataRetrieval(
    title: string,
    message: string,
    duration = 420,
  ): void {
    console.log('TODO:', title, message);
    // this.loader.openBackdrop(title, message);
    setTimeout(() => {
      // this.loader.closeBackdrop();
      this.tabAnimationIndex.update((i) => i + 1);
    }, duration);
  }

  constructor() {
    effect(() => {
      const orders = this.store.items();
      console.log(orders);
    });
    this.store.patchQuery({
      search: '',
      pageIndex: this.pageIndex(),
      pageSize: this.pageSize(),
    });
  }
}
