export const TRANSACTION_REPORT_DATE_WINDOWS = [
  'selected',
  'today',
  'week',
  'month',
  'year',
] as const;

export type TransactionReportDateWindow =
  (typeof TRANSACTION_REPORT_DATE_WINDOWS)[number];

export interface TransactionReportDateBounds {
  readonly dateFrom: string;
  readonly dateTo: string;
}

/** YYYY-MM-DD for a date interpreted in the browser's local calendar. */
export function localCalendarDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Inclusive ISO timestamp bounds for the Phase 12/13 local-calendar windows. */
export function transactionReportDateBounds(
  window: TransactionReportDateWindow,
  selectedDate: string,
  now = new Date(),
): TransactionReportDateBounds {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );
  const localStart = (date: Date): string =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString();

  switch (window) {
    case 'selected': {
      const requestedDate = new Date(`${selectedDate}T00:00:00`);
      const date = Number.isNaN(requestedDate.getTime())
        ? todayStart
        : requestedDate;
      return {
        dateFrom: localStart(date),
        dateTo: new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          23,
          59,
          59,
          999,
        ).toISOString(),
      };
    }
    case 'today':
      return {
        dateFrom: todayStart.toISOString(),
        dateTo: todayEnd.toISOString(),
      };
    case 'week': {
      const mondayOffset = (now.getDay() + 6) % 7;
      const monday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - mondayOffset,
      );
      return { dateFrom: localStart(monday), dateTo: todayEnd.toISOString() };
    }
    case 'month':
      return {
        dateFrom: localStart(new Date(now.getFullYear(), now.getMonth(), 1)),
        dateTo: todayEnd.toISOString(),
      };
    case 'year':
      return {
        dateFrom: localStart(
          new Date(now.getFullYear(), now.getMonth() - 11, 1),
        ),
        dateTo: todayEnd.toISOString(),
      };
  }
}
