import {
  calculateOrderTotals,
  Order,
  OrderSchema,
  SchemaInput,
} from '@lib/shared-domain';
import { TimeUtil } from '@lib/shared-utils';

export const orders: SchemaInput<typeof OrderSchema>[] = [
  {
    id: 'ord-001',
    customerName: 'Budi',
    cashierId: 'cashier-001',
    items: [
      {
        productId: 'p-001',
        name: 'Nasi Goreng Spesial',
        unitPrice: 25000,
        quantity: 2,
        subtotal: 50000,
      },
      {
        productId: 'p-004',
        name: 'Es Teh Manis',
        unitPrice: 5000,
        quantity: 2,
        subtotal: 10000,
      },
    ],
    subtotal: 60000,
    discount: 0,
    tax: 6600,
    total: 66600,
    status: 'PAID',
    createdAt: TimeUtil.getRelativeIso(0, '08:10:00Z'),
    updatedAt: TimeUtil.getRelativeIso(0, '08:14:00Z'),
  },
  {
    id: 'ord-002',
    customerName: 'Siti',
    cashierId: 'cashier-001',
    items: [
      {
        productId: 'p-002',
        name: 'Mie Ayam Bakso',
        unitPrice: 20000,
        quantity: 1,
        subtotal: 20000,
      },
      {
        productId: 'p-003',
        name: 'Ayam Geprek',
        unitPrice: 22000,
        quantity: 1,
        subtotal: 22000,
        note: 'Extra pedas',
      },
      {
        productId: 'p-005',
        name: 'Kopi Susu',
        unitPrice: 15000,
        quantity: 1,
        subtotal: 15000,
      },
    ],
    subtotal: 57000,
    discount: 5000,
    tax: 5720,
    total: 57720,
    status: 'PAID',
    createdAt: TimeUtil.getRelativeIso(0, '09:05:00Z'),
    updatedAt: TimeUtil.getRelativeIso(0, '09:08:00Z'),
  },
  {
    id: 'ord-003',
    cashierId: 'cashier-001',
    items: [
      {
        productId: 'p-003',
        name: 'Ayam Geprek',
        unitPrice: 22000,
        quantity: 3,
        subtotal: 66000,
      },
    ],
    subtotal: 66000,
    discount: 0,
    tax: 7260,
    total: 73260,
    status: 'CANCELED',
    createdAt: TimeUtil.getRelativeIso(0, '10:20:00Z'),
    updatedAt: TimeUtil.getRelativeIso(0, '10:22:00Z'),
    cancelReason: 'Customer changed their mind',
  },
  {
    id: 'ord-004',
    customerName: 'Andi',
    cashierId: 'cashier-002',
    items: [
      {
        productId: 'p-005',
        name: 'Kopi Susu',
        unitPrice: 15000,
        quantity: 2,
        subtotal: 30000,
      },
    ],
    subtotal: 30000,
    discount: 0,
    tax: 3300,
    total: 33300,
    status: 'CANCELED',
    createdAt: TimeUtil.getRelativeIso(1, '11:00:00Z'),
    updatedAt: TimeUtil.getRelativeIso(1, '11:03:00Z'),
    cancelReason: 'Card payment failed',
  },
  {
    id: 'ord-005',
    customerName: 'Rina',
    cashierId: 'cashier-001',
    items: [
      {
        productId: 'p-001',
        name: 'Nasi Goreng Spesial',
        unitPrice: 25000,
        quantity: 2,
        subtotal: 50000,
      },
      {
        productId: 'p-006',
        name: 'Air Mineral',
        unitPrice: 4000,
        quantity: 2,
        subtotal: 8000,
      },
    ],
    subtotal: 58000,
    discount: 0,
    tax: 6380,
    total: 64380,
    status: 'PENDING',
    createdAt: TimeUtil.getRelativeIso(0, '11:10:00Z'),
    updatedAt: TimeUtil.getRelativeIso(0, '11:11:00Z'),
  },
  {
    id: 'ord-006',
    cashierId: 'cashier-001',
    items: [
      {
        productId: 'p-002',
        name: 'Mie Ayam Bakso',
        unitPrice: 20000,
        quantity: 1,
        subtotal: 20000,
      },
      {
        productId: 'p-004',
        name: 'Es Teh Manis',
        unitPrice: 5000,
        quantity: 1,
        subtotal: 5000,
      },
    ],
    subtotal: 25000,
    discount: 0,
    tax: 2750,
    total: 27750,
    status: 'PENDING',
    createdAt: TimeUtil.getRelativeIso(0, '11:30:00Z'),
    updatedAt: TimeUtil.getRelativeIso(0, '11:30:00Z'),
  },
  {
    id: 'ord-007',
    customerName: 'Fajar',
    cashierId: 'cashier-002',
    items: [
      {
        productId: 'p-005',
        name: 'Kopi Susu',
        unitPrice: 15000,
        quantity: 2,
        subtotal: 30000,
        note: 'Less ice',
      },
      {
        productId: 'p-007',
        name: 'Kerupuk',
        unitPrice: 3000,
        quantity: 2,
        subtotal: 6000,
      },
    ],
    subtotal: 36000,
    discount: 0,
    tax: 3960,
    total: 39960,
    status: 'PENDING',
    createdAt: TimeUtil.getRelativeIso(0, '12:15:00Z'),
    updatedAt: TimeUtil.getRelativeIso(0, '12:15:00Z'),
  },
  {
    id: 'ord-008',
    customerName: 'Maya',
    cashierId: 'cashier-001',
    items: [
      {
        productId: 'p-003',
        name: 'Ayam Geprek',
        unitPrice: 22000,
        quantity: 2,
        subtotal: 44000,
      },
      {
        productId: 'p-004',
        name: 'Es Teh Manis',
        unitPrice: 5000,
        quantity: 2,
        subtotal: 10000,
      },
    ],
    subtotal: 54000,
    discount: 4000,
    tax: 5500,
    total: 55500,
    status: 'PAID',
    createdAt: TimeUtil.getRelativeIso(1, '09:40:00Z'),
    updatedAt: TimeUtil.getRelativeIso(1, '09:45:00Z'),
  },
  ...Array.from({ length: 12 }, (_, index) => {
    const quantity = (index % 3) + 1;
    const unitPrice = index % 2 === 0 ? 15000 : 5000;
    const items = [
      {
        productId: index % 2 === 0 ? 'p-005' : 'p-004',
        name: index % 2 === 0 ? 'Kopi Susu' : 'Es Teh Manis',
        unitPrice,
        quantity,
        subtotal: unitPrice * quantity,
      },
    ];
    const totals = calculateOrderTotals(
      items.map(({ unitPrice: price, quantity: itemQuantity }) => ({
        unitPrice: price,
        quantity: itemQuantity,
      })),
      0,
    );
    const hour = 13 + Math.floor(index / 2);
    const minute = index % 2 === 0 ? '00' : '30';
    const createdAt = TimeUtil.getRelativeIso(
      0,
      `${String(hour).padStart(2, '0')}:${minute}:00Z`,
    );

    return {
      id: `ord-${String(index + 9).padStart(3, '0')}`,
      customerName: `Customer ${index + 1}`,
      cashierId: index % 2 === 0 ? 'cashier-001' : 'cashier-002',
      items,
      ...totals,
      status: index % 2 === 0 ? 'PENDING' : 'PAID',
      createdAt,
      updatedAt: createdAt,
    } satisfies Order;
  }),
];
