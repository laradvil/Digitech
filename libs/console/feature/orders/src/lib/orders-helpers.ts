import { formatPosDate } from '@lib/console-core';
import { Order, OrderStatus } from '@lib/shared-domain';
import { PosTone } from '@lib/shared-ui';
import { TimeUtil } from '@lib/shared-utils';

export type ActiveOrderSort = 'time-desc' | 'time-asc' | 'status';

export type DateFilterMode =
  | 'today'
  | 'yesterday'
  | 'last_week'
  | 'last_month'
  | 'custom';

export interface OrderTabCounts {
  readonly active: number;
  readonly completed: number;
  readonly canceled: number;
}

export function getTodayString(): string {
  return localDateKey(new Date());
}

export function getYesterdayString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDateKey(d);
}

export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeOrderDateRange(
  mode: DateFilterMode,
  customDate: string,
): { dateFrom: string; dateTo: string } {
  const now = new Date();
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  );

  if (mode === 'today') {
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0,
    );
    return {
      dateFrom: TimeUtil.toUTCNoMs(start),
      dateTo: TimeUtil.toUTCNoMs(endOfToday),
    };
  }

  if (mode === 'yesterday') {
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      0,
      0,
      0,
      0,
    );
    const end = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      23,
      59,
      59,
      999,
    );
    return {
      dateFrom: TimeUtil.toUTCNoMs(start),
      dateTo: TimeUtil.toUTCNoMs(end),
    };
  }

  if (mode === 'last_week') {
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 7,
      0,
      0,
      0,
      0,
    );
    return {
      dateFrom: TimeUtil.toUTCNoMs(start),
      dateTo: TimeUtil.toUTCNoMs(endOfToday),
    };
  }

  if (mode === 'last_month') {
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 30,
      0,
      0,
      0,
      0,
    );
    return {
      dateFrom: TimeUtil.toUTCNoMs(start),
      dateTo: TimeUtil.toUTCNoMs(endOfToday),
    };
  }

  const [year, month, day] = customDate.split('-').map(Number);
  const start = new Date(year, month - 1, day, 0, 0, 0, 0);
  const end = new Date(year, month - 1, day, 23, 59, 59, 999);
  return {
    dateFrom: TimeUtil.toUTCNoMs(start),
    dateTo: TimeUtil.toUTCNoMs(end),
  };
}

export function formatDateDisplay(
  isoDateString: string,
  locale: string,
): string {
  if (!isoDateString) return '';
  const [year, month, day] = isoDateString.split('-').map(Number);
  return formatPosDate(new Date(year, month - 1, day), 'd MMM y', locale);
}

export function orderStatusTone(status: OrderStatus): PosTone {
  switch (status) {
    case 'PAID':
      return 'yasha';
    case 'PENDING':
      return 'kaya';
    case 'CANCELED':
      return 'dagon';
  }
}

export function orderStatusIcon(status: OrderStatus): string {
  switch (status) {
    case 'PAID':
      return 'check_circle';
    case 'PENDING':
      return 'hourglass_top';
    case 'CANCELED':
      return 'cancel';
  }
}

export function getDisplayOrderId(orderId: string): string {
  return orderId.length > 12 ? `${orderId.slice(0, 8)}…` : orderId;
}

export function getOrderCashierDisplay(order: Order): string {
  return order.cashierName || order.cashierId;
}

export function getFirstOrderNote(order: Order): string | null {
  const itemWithNote = order.items.find((item) => !!item.note);
  return itemWithNote?.note
    ? `"${itemWithNote.note}" (${itemWithNote.name})`
    : null;
}
