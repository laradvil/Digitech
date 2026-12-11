import type { Order } from '@lib/console-domain';

export interface TodayShiftSummary {
  readonly paidOrders: number;
  readonly sales: number;
  readonly averageTicket: number;
}

export interface LockScreenWidgetData {
  readonly activeOrders: readonly Order[];
  readonly todayShiftSummary: TodayShiftSummary | null;
}

/** Reads only lock-screen widget data authorized for the signed-in user. */
export abstract class LockScreenWidgetRepo {
  abstract getForCurrentUser(): Promise<LockScreenWidgetData>;
}
