import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MatDatepickerInputEvent,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTableModule } from '@angular/material/table';
import { LocalizationService } from '@console/core';
import {
  activeSessionToUser,
  AuthRepo,
  AuthSessionStore,
  RoleAccessService,
  TransactionReportRepo,
} from '@console/data-access';
import {
  localCalendarDate,
  transactionReportDateBounds,
} from '@console/domain';
import type { TransactionReportDateWindow } from '@console/domain';
import type {
  TransactionReportQueryInput,
  TransactionReportTotals,
} from '@console/domain';
import {
  MetricSummary,
  type MetricSummaryItem,
} from '@console/ui-metric-summary';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
  PosToneDirective,
} from '@shared/ui-common';

const RANGE_LABELS: Record<TransactionReportDateWindow, string> = {
  selected: 'dashboard.selectedDate',
  today: 'dashboard.today',
  week: 'dashboard.week',
  month: 'dashboard.month',
  year: 'dashboard.lastYear',
};

@Component({
  selector: 'pos-console-feature-dashboard-page',
  templateUrl: './dashboard.page.html',
  styles: [
    `
      :host {
        display: block;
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
        min-height: 2.75rem;
        background-color: var(--pos-sys-surface-container-high);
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
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatDatepickerModule,
    MatIconModule,
    MatMenuModule,
    MatTableModule,
    MetricSummary,
    PageHeader,
    PosCyberSurfaceDirective,
    PosToneDirective,
  ],
})
export class DashboardPage {
  readonly i18n = inject(LocalizationService);
  readonly auth = inject(AuthRepo);
  private readonly sessionStore = inject(AuthSessionStore);
  private readonly access = inject(RoleAccessService);
  private readonly reports = inject(TransactionReportRepo);

  /**
   * Phase 00-first identity (legacy fallback only when no Phase 00
   * session exists), matching the guards' resolution so the dashboard's
   * role filter and report query work for Phase 00 users.
   */
  private readonly currentUser = computed(() => {
    const session = this.sessionStore.session();
    if (session) {
      return session.status === 'ACTIVE'
        ? activeSessionToUser(session)
        : null;
    }
    return this.auth.currentUser();
  });

  readonly dateWindow = signal<TransactionReportDateWindow>('today');
  readonly selectedDate = signal(localCalendarDate(new Date()));
  readonly selectedDateValue = computed(
    () => new Date(`${this.selectedDate()}T00:00:00`),
  );
  readonly canReadReports = computed(() => this.access.can('reports:read'));
  readonly canViewWorkspace = computed(
    () =>
      this.currentUser()?.role !== 'CASHIER' &&
      this.access.can('orders:filter-any-date'),
  );
  readonly canChooseDateWindow = this.canViewWorkspace;
  readonly effectiveDateWindow = computed(() =>
    this.canChooseDateWindow() ? this.dateWindow() : 'today',
  );
  readonly dateWindowLabel = computed(() =>
    this.effectiveDateWindow() === 'selected'
      ? this.i18n.formatDate(this.selectedDateValue(), 'mediumDate')
      : this.i18n.t(RANGE_LABELS[this.effectiveDateWindow()]),
  );
  readonly query = computed<TransactionReportQueryInput | undefined>(() => {
    const user = this.currentUser();
    const workspaceId = this.access.activeWorkspaceId();
    if (
      !this.canReadReports() ||
      !user ||
      user.status !== 'ACTIVE' ||
      !workspaceId
    ) {
      return undefined;
    }
    return {
      ...transactionReportDateBounds(
        this.effectiveDateWindow(),
        this.selectedDate(),
      ),
      pageIndex: 0,
      pageSize: 10,
      includeCashierSummaries: true,
    };
  });
  readonly report = resource({
    params: this.query,
    loader: ({ params, abortSignal }) =>
      this.reports.list(params, { signal: abortSignal }),
  });
  readonly totals = computed(() =>
    this.canReadReports() && !this.report.isLoading() && this.report.hasValue()
      ? this.report.value().totals
      : null,
  );
  readonly summaryMetrics = computed<readonly MetricSummaryItem[]>(() => {
    const totals = this.totals();
    if (!totals) return [];
    const averageTicket = this.averageTicket(totals);
    const canceledShare = totals.rowCount
      ? (totals.canceledCount / totals.rowCount) * 100
      : 0;
    return [
      {
        label: this.i18n.t('dashboard.completedCount'),
        value:
          this.i18n.formatNumber(totals.completedCount) ??
          String(totals.completedCount),
        icon: 'task_alt',
        tone: 'yasha',
      },
      {
        label: this.i18n.t('dashboard.averageTicket'),
        value: this.i18n.formatCurrency(averageTicket) ?? '',
        icon: 'receipt_long',
        tone: 'kaya',
      },
      {
        label: this.i18n.t('dashboard.paidRevenue'),
        value: this.i18n.formatCurrency(totals.paidRevenue) ?? '',
        icon: 'payments',
        tone: 'kaya',
      },
      {
        label: this.i18n.t('dashboard.canceledCount'),
        value:
          this.i18n.formatNumber(totals.canceledCount) ??
          String(totals.canceledCount),
        icon: 'block',
        tone: 'sange',
      },
      {
        label: this.i18n.t('dashboard.canceledAmount'),
        value: this.i18n.formatCurrency(totals.canceledAmount) ?? '',
        icon: 'money_off',
        tone: 'radiance',
      },
      {
        label: this.i18n.t('dashboard.canceledShare'),
        value: `${this.i18n.formatNumber(canceledShare, '1.0-1') ?? '0'}%`,
        icon: 'pie_chart',
        tone: 'dagon',
      },
    ];
  });
  readonly cashierSummaries = computed(() =>
    this.canReadReports() && !this.report.isLoading() && this.report.hasValue()
      ? this.report.value().cashierSummaries
      : [],
  );
  readonly cashierColumns = [
    'cashier',
    'completed',
    'canceled',
    'paidRevenue',
    'averageTicket',
  ];

  setDateWindow(window: TransactionReportDateWindow): void {
    this.dateWindow.set(window);
  }

  setSelectedDate(event: MatDatepickerInputEvent<Date>): void {
    const value = event.value;
    if (!value) return;
    this.selectedDate.set(localCalendarDate(value));
    this.dateWindow.set('selected');
  }

  averageTicket(totals: TransactionReportTotals): number {
    return totals.completedCount > 0
      ? totals.paidRevenue / totals.completedCount
      : 0;
  }
}
