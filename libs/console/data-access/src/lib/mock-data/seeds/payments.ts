import { PaymentSchema, SchemaInput } from '@lib/shared-domain';
import { TimeUtil } from '@lib/shared-utils';

export const payments: SchemaInput<typeof PaymentSchema>[] = [
  {
    id: 'pay-001',
    orderId: 'ord-001',
    method: 'CASH',
    amountDue: 66600,
    amountPaid: 70000,
    change: 3400,
    status: 'SUCCESS',
    paidAt: TimeUtil.getRelativeIso(0, '08:14:00Z'),
  },
  {
    id: 'pay-002',
    orderId: 'ord-002',
    method: 'QRIS',
    amountDue: 57720,
    amountPaid: 57720,
    change: 0,
    status: 'SUCCESS',
    paidAt: TimeUtil.getRelativeIso(0, '09:08:00Z'),
  },
  {
    id: 'pay-004',
    orderId: 'ord-004',
    method: 'CARD',
    amountDue: 33300,
    amountPaid: 0,
    change: 0,
    status: 'FAILED',
    failureReason: 'Card payment failed',
  },
  {
    id: 'pay-005',
    orderId: 'ord-005',
    method: 'E_WALLET',
    amountDue: 64380,
    amountPaid: 0,
    change: 0,
    status: 'PENDING',
  },
  {
    id: 'pay-008',
    orderId: 'ord-008',
    method: 'QRIS',
    amountDue: 55500,
    amountPaid: 55500,
    change: 0,
    status: 'SUCCESS',
    paidAt: TimeUtil.getRelativeIso(1, '09:45:00Z'),
  },
];
