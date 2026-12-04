import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MatDatepickerInputEvent,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { BreakpointService, RouteTransitionService } from '@lib/console-core';
import { OrderStore } from '@lib/console-data-access';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import { Id, ViewLayout } from '@lib/shared-domain';

type OrderStatus = 'active' | 'canceled' | 'completed';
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

// eslint-disable-next-line @typescript-eslint/no-unused-vars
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
  readonly selectedStatus = signal<OrderStatus>('active');
  readonly dateFilterMode = signal<DateFilterMode>('today');
  readonly selectedDate = signal<string>(getTodayString());
  readonly activeOrderSort = signal<ActiveOrderSort>('time-desc');
  readonly pageSize = signal(6);
  readonly pageSizeOptions = [6, 12, 24];
  readonly pageIndex = signal(0);

  // Animation and loader state
  readonly tabAnimationIndex = signal<number>(0);

  readonly selectedDateAsDate = computed(() => {
    const [year, month, day] = this.selectedDate().split('-').map(Number);
    return new Date(year, month - 1, day);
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
    const orders = this.store.items();
    console.log(orders);
  }
}
