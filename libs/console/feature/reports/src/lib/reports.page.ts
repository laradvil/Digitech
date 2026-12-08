import { DatePipe } from '@angular/common';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { LocalizationService } from '@lib/console-core';
import { AuthRepo, TransactionReportRepo } from '@lib/console-data-access';
import { SimpleTabs, type TabOptions } from '@lib/console-ui-simple-tabs';
import type { TransactionReportQueryInput, TransactionReportRow } from '@lib/shared-domain';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCascadeItemDirective,
  PosCyberSurfaceDirective,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui';
import type { PosTone } from '@lib/shared-ui';

type Range = 'selected' | 'today' | 'week' | 'month' | 'year';
type StatusFilter = 'ALL' | 'CANCELED' | 'SUCCEEDED';
interface ReportMetric {
  readonly label: string;
  readonly value: string;
  readonly icon: string;
  readonly tone: PosTone;
}

const PAGE_SIZES = [10, 25, 50, 100] as const;
type ReportPageSize = (typeof PAGE_SIZES)[number];
const RANGE_LABELS: Record<Range, string> = {
  selected: 'console.reports.selectedDate',
  today: 'console.reports.today',
  week: 'console.reports.week',
  month: 'console.reports.month',
  year: 'console.reports.lastYear',
};

function localDay(date: Date, end = false): string {
  const value = new Date(date.getFullYear(), date.getMonth(), date.getDate(), end ? 23 : 0, end ? 59 : 0, end ? 59 : 0, end ? 999 : 0);
  return value.toISOString();
}

function rangeBounds(range: Range, selectedDate: string): { dateFrom: string; dateTo: string } {
  const now = new Date();
  if (range === 'selected') {
    const day = selectedDate ? new Date(`${selectedDate}T00:00:00`) : now;
    return { dateFrom: localDay(day), dateTo: localDay(day, true) };
  }
  if (range === 'today') return { dateFrom: localDay(now), dateTo: localDay(now, true) };
  if (range === 'week') {
    const mondayOffset = (now.getDay() + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
    return { dateFrom: localDay(monday), dateTo: localDay(now, true) };
  }
  if (range === 'month') return { dateFrom: localDay(new Date(now.getFullYear(), now.getMonth(), 1)), dateTo: localDay(now, true) };
  return { dateFrom: localDay(new Date(now.getFullYear(), now.getMonth() - 11, 1)), dateTo: localDay(now, true) };
}

@Component({
  selector: 'pos-console-feature-reports',
  templateUrl: './reports.page.html',
  styles: [`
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
  background-color: color-mix(in srgb, var(--pos-sys-primary) 6%, transparent);
}
  `],
  imports: [
    DatePipe,
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    MatTableModule,
    PageHeader,
    PosCascadeItemDirective,
    PosCyberSurfaceDirective,
    PosToneDirective,
    SimpleTabs,
    StatusBadge,
  ],
})
export class ReportsPage {
  readonly i18n = inject(LocalizationService);
  private readonly repo = inject(TransactionReportRepo);
  readonly auth = inject(AuthRepo);
  readonly range = signal<Range>('today');
  readonly selectedDate = signal(new Date().toISOString().slice(0, 10));
  readonly selectedDateValue = computed(() => new Date(`${this.selectedDate()}T00:00:00`));
  readonly rangeLabel = computed(() => this.range() === 'selected'
    ? this.i18n.formatDate(this.selectedDateValue(), 'mediumDate')
    : this.i18n.t(RANGE_LABELS[this.range()]));
  readonly status = signal<StatusFilter>('ALL');
  readonly statusOptions = computed<TabOptions<StatusFilter>>(() => [
    { label: this.i18n.t('console.reports.allStatuses'), value: 'ALL', icon: 'list' },
    { label: this.i18n.t('console.reports.completedPaid'), value: 'SUCCEEDED', icon: 'task_alt' },
    { label: this.i18n.t('console.reports.canceled'), value: 'CANCELED', icon: 'block' },
  ]);
  readonly pageIndex = signal(0);
  readonly pageSize = signal<ReportPageSize>(10);
  readonly canChooseRange = computed(() => this.auth.currentUser()?.role !== 'CASHIER');
  readonly query = computed<TransactionReportQueryInput>(() => ({
    ...rangeBounds(this.canChooseRange() ? this.range() : 'today', this.selectedDate()),
    status: this.status() === 'ALL' ? undefined : this.status() === 'SUCCEEDED' ? 'SUCCEEDED' : 'CANCELED',
    pageIndex: this.pageIndex(), pageSize: this.pageSize(),
  }));
  readonly report = resource({ params: this.query, loader: ({ params, abortSignal }) => this.repo.list(params, { signal: abortSignal }) });
  readonly result = computed(() => this.report.hasValue() ? this.report.value() : null);
  readonly rows = computed<readonly TransactionReportRow[]>(() => this.report.hasValue() ? this.report.value().items : []);
  readonly totals = computed(() => this.report.hasValue() ? this.report.value().totals : null);
  readonly summaryItems = computed<readonly ReportMetric[]>(() => {
    const summary = this.totals();
    if (!summary) return [];
    return [
      { label: this.i18n.t('console.reports.completedCount'), value: this.i18n.formatNumber(summary.completedCount) ?? String(summary.completedCount), icon: 'task_alt', tone: 'yasha' },
      { label: this.i18n.t('console.reports.canceledCount'), value: this.i18n.formatNumber(summary.canceledCount) ?? String(summary.canceledCount), icon: 'block', tone: 'dagon' },
      { label: this.i18n.t('console.reports.paidRevenue'), value: this.amount(summary.paidRevenue), icon: 'payments', tone: 'kaya' },
      { label: this.i18n.t('console.reports.canceledAmount'), value: this.amount(summary.canceledAmount), icon: 'money_off', tone: 'radiance' },
    ];
  });
  readonly pageSizeOptions = [...PAGE_SIZES];
  readonly displayedColumns = ['date', 'order', 'customer', 'cashier', 'status', 'payment', 'amount'];

  setRange(range: Range): void { this.range.set(range); this.pageIndex.set(0); }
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
  setStatus(status: StatusFilter): void { this.status.set(status); this.pageIndex.set(0); }
  pageChanged(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    const pageSize = PAGE_SIZES.find((size) => size === event.pageSize);
    if (pageSize !== undefined) this.pageSize.set(pageSize);
  }
  amount(value: number): string { return this.i18n.formatCurrency(value) ?? ''; }
}
