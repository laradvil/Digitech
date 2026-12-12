import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MatDatepickerInputEvent,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { LocalizationService } from '@lib/console-core';
import {
  RoleAccessService,
  TransactionReportRepo,
} from '@lib/console-data-access';
import {
  localCalendarDate,
  transactionReportDateBounds,
} from '@lib/console-domain';
import type { TransactionReportDateWindow } from '@lib/console-domain';
import type {
  TransactionReportQueryInput,
  TransactionReportRow,
} from '@lib/console-domain';
import {
  MetricSummary,
  type MetricSummaryItem,
} from '@lib/console-ui-metric-summary';
import { SimpleTabs, type TabOptions } from '@lib/console-ui-simple-tabs';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
  PosToneDirective,
  ShellLoaderService,
  StatusBadge,
} from '@lib/shared-ui-common';

type StatusFilter = 'ALL' | 'CANCELED' | 'SUCCEEDED';
const PAGE_SIZES = [10, 25, 50, 100] as const;
type ReportPageSize = (typeof PAGE_SIZES)[number];
const RANGE_LABELS: Record<TransactionReportDateWindow, string> = {
  selected: 'console.reports.selectedDate',
  today: 'console.reports.today',
  week: 'console.reports.week',
  month: 'console.reports.month',
  year: 'console.reports.lastYear',
};

@Component({
  selector: 'pos-console-feature-reports',
  templateUrl: './reports.page.html',
  styles: [
    `
      :host {
        display: block;
        --mat-table-row-item-container-height: 4.5rem;
        --mat-table-background-color: transparent;
        --mat-table-header-headline-font: var(--pos-font-mono);
        --mat-table-header-headline-size: 0.6875rem;
        --mat-table-header-headline-color: var(--pos-sys-on-surface-variant);
        --mat-table-row-item-outline-color: var(--pos-sys-outline-variant);
      }

      mat-table {
        width: 100%;
        background: transparent;
      }

      mat-table .mat-mdc-header-row {
        background-color: var(--pos-sys-surface-container-high);
        min-height: 2.75rem;
      }

      mat-table .mat-mdc-header-cell {
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      mat-table .mat-mdc-row:hover {
        background-color: color-mix(
          in srgb,
          var(--pos-sys-primary) 6%,
          transparent
        );
      }
    `,
  ],
  imports: [
    DatePipe,
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatDatepickerModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    MatTableModule,
    MetricSummary,
    PageHeader,
    PosCyberSurfaceDirective,
    PosToneDirective,
    SimpleTabs,
    StatusBadge,
  ],
})
export class ReportsPage {
  readonly i18n = inject(LocalizationService);
  private readonly repo = inject(TransactionReportRepo);
  private readonly access = inject(RoleAccessService);
  private readonly shellLoader = inject(ShellLoaderService);
  private readonly destroyRef = inject(DestroyRef);
  readonly range = signal<TransactionReportDateWindow>('today');
  readonly selectedDate = signal(localCalendarDate(new Date()));
  readonly selectedDateValue = computed(
    () => new Date(`${this.selectedDate()}T00:00:00`),
  );
  readonly rangeLabel = computed(() =>
    this.range() === 'selected'
      ? this.i18n.formatDate(this.selectedDateValue(), 'mediumDate')
      : this.i18n.t(RANGE_LABELS[this.range()]),
  );
  readonly status = signal<StatusFilter>('ALL');
  readonly statusOptions = computed<TabOptions<StatusFilter>>(() => [
    {
      label: this.i18n.t('console.reports.allStatuses'),
      value: 'ALL',
      icon: 'list',
    },
    {
      label: this.i18n.t('console.reports.completedPaid'),
      value: 'SUCCEEDED',
      icon: 'task_alt',
    },
    {
      label: this.i18n.t('console.reports.canceled'),
      value: 'CANCELED',
      icon: 'block',
    },
  ]);
  readonly pageIndex = signal(0);
  readonly pageSize = signal<ReportPageSize>(10);
  readonly canChooseRange = computed(() =>
    this.access.can('orders:filter-any-date'),
  );
  readonly query = computed<TransactionReportQueryInput>(() => ({
    ...transactionReportDateBounds(
      this.canChooseRange() ? this.range() : 'today',
      this.selectedDate(),
    ),
    status:
      this.status() === 'ALL'
        ? undefined
        : this.status() === 'SUCCEEDED'
          ? 'SUCCEEDED'
          : 'CANCELED',
    pageIndex: this.pageIndex(),
    pageSize: this.pageSize(),
  }));
  readonly report = resource({
    params: this.query,
    loader: ({ params, abortSignal }) =>
      this.repo.list(params, { signal: abortSignal }),
  });
  readonly result = computed(() =>
    this.report.hasValue() ? this.report.value() : null,
  );
  readonly rows = computed<readonly TransactionReportRow[]>(() =>
    this.report.hasValue() ? this.report.value().items : [],
  );
  readonly totals = computed(() =>
    this.report.hasValue() ? this.report.value().totals : null,
  );
  readonly summaryItems = computed<readonly MetricSummaryItem[]>(() => {
    const summary = this.totals();
    if (!summary) return [];
    return [
      {
        label: this.i18n.t('console.reports.completedCount'),
        value:
          this.i18n.formatNumber(summary.completedCount) ??
          String(summary.completedCount),
        icon: 'task_alt',
        tone: 'yasha',
      },
      {
        label: this.i18n.t('console.reports.canceledCount'),
        value:
          this.i18n.formatNumber(summary.canceledCount) ??
          String(summary.canceledCount),
        icon: 'block',
        tone: 'dagon',
      },
      {
        label: this.i18n.t('console.reports.paidRevenue'),
        value: this.amount(summary.paidRevenue),
        icon: 'payments',
        tone: 'kaya',
      },
      {
        label: this.i18n.t('console.reports.canceledAmount'),
        value: this.amount(summary.canceledAmount),
        icon: 'money_off',
        tone: 'radiance',
      },
    ];
  });
  readonly pageSizeOptions = [...PAGE_SIZES];
  readonly displayedColumns = [
    'date',
    'order',
    'customer',
    'cashier',
    'status',
    'payment',
    'amount',
  ];

  constructor() {
    effect(() => {
      if (this.report.isLoading()) {
        this.shellLoader.openTopLine(
          this.i18n.t('console.reports.title'),
          this.i18n.t('console.reports.loading'),
        );
      } else {
        this.shellLoader.closeTopLine();
      }
    });
    this.destroyRef.onDestroy(() => this.shellLoader.closeTopLine());
  }

  setRange(range: TransactionReportDateWindow): void {
    this.range.set(range);
    this.pageIndex.set(0);
  }
  setDate(event: MatDatepickerInputEvent<Date>): void {
    const value = event.value;
    if (!value) return;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    this.selectedDate.set(`${year}-${month}-${day}`);
    this.range.set('selected');
    this.pageIndex.set(0);
  }
  setStatus(status: StatusFilter): void {
    this.status.set(status);
    this.pageIndex.set(0);
  }
  pageChanged(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    const pageSize = PAGE_SIZES.find((size) => size === event.pageSize);
    if (pageSize !== undefined) this.pageSize.set(pageSize);
  }
  amount(value: number): string {
    return this.i18n.formatCurrency(value) ?? '';
  }
}
