import { ReceiptSchema, SchemaInput } from '@lib/console-domain';
import { TimeUtil } from '@lib/shared-utils';

export const receipts: SchemaInput<typeof ReceiptSchema>[] = [
  {
    id: 'rcpt-001',
    receiptNumber: 'INV-20261015-0001',
    transactionId: 'trx-001',
    orderId: 'ord-001',
    storeName: 'Warung Kendari',
    cashierName: 'Dewi',
    customerName: 'Budi',
    lines: [
      {
        name: 'Nasi Goreng Spesial',
        quantity: 2,
        unitPrice: 25000,
        subtotal: 50000,
      },
      {
        name: 'Es Teh Manis',
        quantity: 2,
        unitPrice: 5000,
        subtotal: 10000,
      },
    ],
    subtotal: 60000,
    discount: 0,
    tax: 6600,
    total: 66600,
    paymentMethod: 'CASH',
    amountPaid: 70000,
    change: 3400,
    issuedAt: TimeUtil.getRelativeIso(0, '08:14:00Z'),
  },
  {
    id: 'rcpt-002',
    receiptNumber: 'INV-20261015-0002',
    transactionId: 'trx-002',
    orderId: 'ord-002',
    storeName: 'Warung Kendari',
    cashierName: 'Dewi',
    customerName: 'Siti',
    lines: [
      {
        name: 'Mie Ayam Bakso',
        quantity: 1,
        unitPrice: 20000,
        subtotal: 20000,
      },
      {
        name: 'Ayam Geprek',
        quantity: 1,
        unitPrice: 22000,
        subtotal: 22000,
      },
      {
        name: 'Kopi Susu',
        quantity: 1,
        unitPrice: 15000,
        subtotal: 15000,
      },
    ],
    subtotal: 57000,
    discount: 5000,
    tax: 5720,
    total: 57720,
    paymentMethod: 'QRIS',
    amountPaid: 57720,
    change: 0,
    issuedAt: TimeUtil.getRelativeIso(0, '09:08:00Z'),
  },
];
