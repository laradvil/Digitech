import type {
  ImagePreset,
  ImageUploadInput,
  ImageUploadOptions,
  Order,
  Product,
} from '@lib/shared-domain';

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
  readonly addImage: (url: string, label: string) => Promise<ImagePreset>;
  readonly removeImage: (url: string) => Promise<void>;
  readonly uploadImage: (
    input: ImageUploadInput,
    label: string,
    options?: ImageUploadOptions,
  ) => Promise<ImagePreset>;
}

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
