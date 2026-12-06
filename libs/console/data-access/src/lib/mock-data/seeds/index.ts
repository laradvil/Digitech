import type {
  ColorPreset,
  ImageFolder,
  ImagePreset,
  Order,
  Payment,
  PosIcon,
  Product,
  ProductCategory,
  Receipt,
  Transaction,
  TransactionHistory,
  User,
} from '@lib/shared-domain';
import {
  ColorPresetSchema,
  ImageFolderSchema,
  ImagePresetSchema,
  OrderSchema,
  PaymentSchema,
  POS_ICON_PRESETS,
  PosIconSchema,
  PRODUCT_CATEGORY_COLOR_PRESETS,
  ProductCategorySchema,
  ProductSchema,
  ReceiptSchema,
  TransactionHistorySchema,
  TransactionSchema,
  UserSchema,
} from '@lib/shared-domain';

import { imagePresets } from './image-presets';
import { orders } from './orders';
import { payments } from './payments';
import { productCategories } from './product-categories';
import { products } from './products';
import { receipts } from './receipts';
import { transactions } from './transactions';
import { transactionHistories } from './transactions-history';
import { users } from './users';

export interface Seed {
  users: User[];
  products: Product[];
  productCategories: ProductCategory[];
  payments: Payment[];
  orders: Order[];
  transactions: Transaction[];
  receipts: Receipt[];
  transactionHistories: TransactionHistory[];
  posIcons: PosIcon[];
  colors: ColorPreset[];
  images: ImagePreset[];
  imageFolders: ImageFolder[];
}

export function loadSeed(): Seed {
  return {
    users: UserSchema.array().parse(users),
    productCategories: ProductCategorySchema.array().parse(productCategories),
    products: ProductSchema.array().parse(products),
    payments: PaymentSchema.array().parse(payments),
    orders: OrderSchema.array().parse(orders),
    receipts: ReceiptSchema.array().parse(receipts),
    transactions: TransactionSchema.array().parse(transactions),
    transactionHistories:
      TransactionHistorySchema.array().parse(transactionHistories),
    posIcons: PosIconSchema.array().parse(POS_ICON_PRESETS),
    colors: ColorPresetSchema.array().parse(PRODUCT_CATEGORY_COLOR_PRESETS),
    images: ImagePresetSchema.array().parse(imagePresets),
    imageFolders: ImageFolderSchema.array().parse([]),
  };
}
