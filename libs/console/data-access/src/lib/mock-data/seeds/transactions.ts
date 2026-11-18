import { SchemaInput, TransactionSchema } from '@lib/shared-domain';
import { TimeUtil } from '@lib/shared-utils';

export const transactions: SchemaInput<typeof TransactionSchema>[] = [
  {
    id: 'trx-001',
    orderId: 'ord-001',
    paymentId: 'pay-001',
    status: 'SUCCEEDED',
    total: 66600,
    receiptId: 'rcpt-001',
    cashierId: 'cashier-001',
    completedAt: TimeUtil.getRelativeIso(0, '08:14:00Z'),
  },
  {
    id: 'trx-002',
    orderId: 'ord-002',
    paymentId: 'pay-002',
    status: 'SUCCEEDED',
    total: 57720,
    receiptId: 'rcpt-002',
    cashierId: 'cashier-001',
    completedAt: TimeUtil.getRelativeIso(0, '09:08:00Z'),
  },
  {
    id: 'trx-003',
    orderId: 'ord-003',
    status: 'CANCELED',
    total: 73260,
    cashierId: 'cashier-001',
    completedAt: TimeUtil.getRelativeIso(0, '10:22:00Z'),
    cancelReason: 'Customer changed their mind',
  },
  {
    id: 'trx-004',
    orderId: 'ord-004',
    paymentId: 'pay-004',
    status: 'CANCELED',
    total: 33300,
    cashierId: 'cashier-002',
    completedAt: TimeUtil.getRelativeIso(1, '11:03:00Z'),
    cancelReason: 'Card payment failed',
  },
  {
    id: 'trx-008',
    orderId: 'ord-008',
    paymentId: 'pay-008',
    status: 'SUCCEEDED',
    total: 55500,
    receiptId: 'rcpt-008',
    cashierId: 'cashier-001',
    completedAt: TimeUtil.getRelativeIso(1, '09:45:00Z'),
  },
];
