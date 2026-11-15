import type {
  Order,
  Payment,
  Product,
  ProductCategory,
  Receipt,
  Transaction,
  TransactionHistory,
  User,
} from "@lib/shared-domain";
import {
  OrderSchema,
  PaymentSchema,
  ProductCategorySchema,
  ProductSchema,
  ReceiptSchema,
  TransactionHistorySchema,
  TransactionSchema,
  UserSchema,
} from "@lib/shared-domain";

import { orders } from "./orders";
import { payments } from "./payments";
import { productCategories } from "./product-categories";
import { products } from "./products";
import { receipts } from "./receipts";
import { transactions } from "./transactions";
import { transactionsHistory } from "./transactions-history";
import { users } from "./users";

export interface Seed {
  users: User[];
  products: Product[];
  productCategories: ProductCategory[];
  payments: Payment[];
  orders: Order[];
  transactions: Transaction[];
  receipts: Receipt[];
  transactionsHistory: TransactionHistory;
}

export function loadSeed(): Seed {
  return {
    users: UserSchema.array().parse(users),
    products: ProductSchema.array().parse(products),
    productCategories: ProductCategorySchema.array().parse(productCategories),
    payments: PaymentSchema.array().parse(payments),
    orders: OrderSchema.array().parse(orders),
    transactions: TransactionSchema.array().parse(transactions),
    receipts: ReceiptSchema.array().parse(receipts),
    transactionsHistory: TransactionHistorySchema.parse(transactionsHistory),
  };
}
