import {
  calculateOrderTotals,
  OrderItem,
  OrderSchema,
  OrderStatus,
  Product,
  SchemaInput,
} from '@console/domain';
import { TimeUtil } from '@shared/utils';

import { products } from './products';

const CUSTOMER_NAMES = [
  'Injoker',
  'Maya',
  'Traxex',
  'Strygwyr',
  'Nevermore',
  'Meepo',
  'Aleria',
] as const;

const CASHIER_IDS = ['u-cashier-1', 'u-cashier-2'] as const;

const ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDING',
  'PAID',
  'PENDING',
  'CANCELED',
  'PAID',
  'PENDING',
] as const;

const CANCEL_REASONS = [
  'Customer changed their mind',
  'Card payment failed',
  'Kitchen out of key ingredient',
  'Duplicate order entry',
  'Customer requested refund before prep',
] as const;

const ITEM_NOTES = [
  'Less ice, extra shot',
  'No MSG, extra spicy',
  'Pack sauces separately',
] as const;

function relativeLocalUtcIso(
  daysAgo: number,
  hour: number,
  minute: number,
): string {
  const now = new Date();
  const d = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysAgo,
    hour,
    minute,
    0,
    0,
  );
  return TimeUtil.toUTCNoMs(d);
}

function pickItems(orderIndex: number, count: number): OrderItem[] {
  const result: OrderItem[] = [];
  for (let offset = 0; offset < count; offset++) {
    const product = products[
      (orderIndex + offset * 2) % products.length
    ] as Product;
    const quantity = ((orderIndex + offset) % 3) + 1;
    result.push({
      productId: product.id,
      name: product.name,
      unitPrice: product.price,
      quantity,
      subtotal: product.price * quantity,
      note:
        offset === 0 && orderIndex % 3 === 0
          ? ITEM_NOTES[orderIndex % ITEM_NOTES.length]
          : undefined,
    });
  }
  return result;
}

function daysAgoForIndex(index: number): number {
  if (index < 15) return 0; // Today (15 orders)
  if (index < 20) return 1; // Yesterday (5 orders)
  if (index < 24) return 3; // Last week (4 orders)
  return 12; // Last month (3 orders)
}

export const orders: SchemaInput<typeof OrderSchema>[] = Array.from(
  { length: 27 },
  (_, index) => {
    const status = ORDER_STATUSES[index % ORDER_STATUSES.length];
    const cancelReason =
      status === 'CANCELED'
        ? CANCEL_REASONS[index % CANCEL_REASONS.length]
        : undefined;
    const itemCount = (index % 3) + 1;
    const items = pickItems(index, itemCount);
    const totals = calculateOrderTotals(
      items.map((x) => ({
        unitPrice: x.unitPrice,
        quantity: x.quantity,
      })),
      0,
    );

    const daysAgo = daysAgoForIndex(index);
    const slot = index < 15 ? index : index % 5;
    const hour = 9 + Math.floor(slot / 2);
    const minute = slot % 2 === 0 ? 0 : 30;
    const createdAt = relativeLocalUtcIso(daysAgo, hour, minute);

    return {
      id: `ord-${String(index + 1).padStart(3, '0')}`,
      workspaceId: 'ws-default',
      customerName: CUSTOMER_NAMES[index % CUSTOMER_NAMES.length],
      cashierId: CASHIER_IDS[index % CASHIER_IDS.length],
      status,
      items,
      createdAt,
      updatedAt: createdAt,
      cancelReason,
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax: totals.tax,
      taxRatePercent: totals.taxRatePercent,
      total: totals.total,
    };
  },
);
