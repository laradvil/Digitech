import type {
  PosIcon,
  Order,
  Payment,
  Product,
  ProductCategory,
  Receipt,
  Transaction,
  TransactionHistory,
  User,
  ImagePreset,
  ColorPreset,
} from '@lib/shared-domain';
import {
  POS_ICON_PRESETS,
  PosIconSchema,
  OrderSchema,
  PaymentSchema,
  ProductCategorySchema,
  ProductSchema,
  ReceiptSchema,
  TransactionHistorySchema,
  TransactionSchema,
  UserSchema,
  ImagePresetSchema,
  ColorPresetSchema,
  PRODUCT_CATEGORY_COLOR_PRESETS,
} from '@lib/shared-domain';

import { orders } from './orders';
import { payments } from './payments';
import { productCategories } from './product-categories';
import { products } from './products';
import { receipts } from './receipts';
import { transactions } from './transactions';
import { transactionsHistory } from './transactions-history';
import { users } from './users';
import { PRODUCT_CATEGORY_IMAGE_PRESETS } from '../constants/product-category-image-presets';

export interface Seed {
  users: User[];
  products: Product[];
  productCategories: ProductCategory[];
  payments: Payment[];
  orders: Order[];
  transactions: Transaction[];
  receipts: Receipt[];
  transactionsHistory: TransactionHistory[];
  posIcons: PosIcon[];
  colors: ColorPreset[];
  images: ImagePreset[];
}

export function loadSeed(): Seed {
  return {
    users: UserSchema.array().parse(users),
    productCategories: ProductCategorySchema.array().parse(productCategories),
    products: ProductSchema.array().parse(products),
    payments: PaymentSchema.array().parse(payments),
    orders: OrderSchema.array().parse(orders),
    transactions: TransactionSchema.array().parse(transactions),
    receipts: ReceiptSchema.array().parse(receipts),
    transactionsHistory:
      TransactionHistorySchema.array().parse(transactionsHistory),
    posIcons: PosIconSchema.array().parse(POS_ICON_PRESETS),
    colors: ColorPresetSchema.array().parse(PRODUCT_CATEGORY_COLOR_PRESETS),
    images: ImagePresetSchema.array().parse(PRODUCT_CATEGORY_IMAGE_PRESETS),
  };
}
