import {
  calculateOrderTotals,
  Order,
  OrderItem,
  OrderSchema,
  OrderStatus,
  Product,
  SchemaInput,
} from '@lib/shared-domain';
import { ObjectUtil, TimeUtil } from '@lib/shared-utils';

import { products } from './products';

function mapToItem(product: Product, quantity = 1): OrderItem {
  return {
    productId: product.id,
    name: product.name,
    unitPrice: product.price,
    quantity,
    subtotal: quantity * product.price,
    note: 'Cuwaio sambalano',
  };
}

function getItems(count: number): OrderItem[] {
  return ObjectUtil.randomFromList(products, count, 'id').map((product) => {
    return mapToItem(product as Product, count);
  });
}

export const orders: SchemaInput<typeof OrderSchema>[] = Array.from(
  { length: 27 },
  (_, index) => {
    const customerNames = [
      'Injoker',
      'Maya',
      'Traxex',
      'Strygwyr',
      'Nevermore',
      'Meepo',
      'Aleria',
    ];
    const reasons = [
      'Customer changed their mind',
      'Card payment failed',
      'Kolumpeo doino',
      'Moko pisa',
      'Polai miano',
      'Mia milawu kuaiko',
    ];
    const status = ObjectUtil.randomFrom<OrderStatus>([
      'PENDING',
      'PAID',
      'CANCELED',
    ]);
    const cancelReason =
      status === 'CANCELED' ? ObjectUtil.randomFrom(reasons) : undefined;
    const quantity = (index % 3) + 1;
    const items: OrderItem[] = getItems(quantity).map((item) => {
      const subtotal = item.unitPrice * item.quantity;
      return {
        productId: item.productId,
        name: item.name,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        subtotal: subtotal,
        note: item.note,
      };
    });
    const totals = calculateOrderTotals(
      items.map((x) => ({
        unitPrice: x.unitPrice,
        quantity: x.quantity,
      })),
      0,
    );
    // Two orders per hour. Starting at 10:00 keeps all 27 orders
    // (10:00–23:00) within valid clock hours for an ISO datetime.
    const hour = 10 + Math.floor(index / 2);
    const minute = index % 2 === 0 ? '00' : '30';
    const createdAt = TimeUtil.getRelativeIso(
      0,
      `${String(hour).padStart(2, '0')}:${minute}:00Z`,
    );
    return {
      id: `ord-${String(index + 1).padStart(3, '0')}`,
      customerName: ObjectUtil.randomFrom(customerNames),
      cashierId: ObjectUtil.randomFrom(['cashier-001', 'cashier-002']),
      status,
      items,
      createdAt,
      updatedAt: createdAt,
      cancelReason,
      // ...totals,
      // taxRatePercent: totals.taxRatePercent,
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax: totals.tax,
      total: totals.total,
    };
  },
);
