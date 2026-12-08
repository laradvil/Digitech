import type {
  ImagePreset,
  Order,
  Product,
} from '@lib/shared-domain';

export * from './lib/access-evaluator';
export * from './lib/access-migration';
export * from './lib/access-policy';
export * from './lib/transaction-report-scope';
export * from './lib/transaction-report-date-window';

export interface ProductDetailDialogData {
  readonly product?: Product;
  readonly dialogTitle?: string;
}

export interface ProductDetailDialogResult {
  readonly updatedProduct?: Product;
  readonly deletedId?: string;
}

export type OrderDetailAction = 'pay' | 'cancel' | 'print';

export interface OrderDetailDialogData {
  readonly order: Order;
  readonly readOnly?: boolean;
}

export interface ImagePickerDialogResult {
  readonly selectedImagePath: string;
  readonly selectedUrl: string;
}

export interface ImagePickerDialogData {
  readonly title?: string;
  readonly subtitle?: string;
  readonly selectedImagePath: string;
  readonly selectedUrl: string;
  readonly images: readonly ImagePreset[];
}

export type ActiveOrderSort = 'time-desc' | 'time-asc';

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
