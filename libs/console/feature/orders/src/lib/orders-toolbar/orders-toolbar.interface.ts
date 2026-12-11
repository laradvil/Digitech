export interface OrdersToolbarTabCounts {
  readonly active: number;
  readonly completed: number;
  readonly canceled: number;
}

export type OrdersToolbarTabActiveSort = 'time-desc' | 'time-asc';

export type OrderToolbarTabDateFilter =
  | 'today'
  | 'yesterday'
  | 'last_week'
  | 'last_month'
  | 'custom';
