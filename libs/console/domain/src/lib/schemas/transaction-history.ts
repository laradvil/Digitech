import { z } from 'zod';

import { OrderSchema } from './order';
import { PaymentSchema } from './payment';
import { ReceiptSchema } from './receipt';
import { TransactionSchema } from './transaction';
import { WorkspaceIdSchema } from './workspace';

export const TransactionHistorySchema = z
  .object({
    workspaceId: WorkspaceIdSchema,
    transaction: TransactionSchema,
    order: OrderSchema,
    payment: PaymentSchema.optional(),
    receipt: ReceiptSchema.optional(),
  })
  .superRefine((history, context) => {
    if (history.order.workspaceId !== history.workspaceId) {
      context.addIssue({
        code: 'custom',
        message: 'Order must belong to the transaction history workspace.',
        path: ['order', 'workspaceId'],
      });
    }
    if (history.transaction.workspaceId !== history.workspaceId) {
      context.addIssue({
        code: 'custom',
        message:
          'Transaction must belong to the transaction history workspace.',
        path: ['transaction', 'workspaceId'],
      });
    }
    if (
      history.payment &&
      history.payment.workspaceId !== history.workspaceId
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Payment must belong to the transaction history workspace.',
        path: ['payment', 'workspaceId'],
      });
    }
    if (history.order.id !== history.transaction.orderId) {
      context.addIssue({
        code: 'custom',
        message: 'Transaction history order must match its transaction.',
        path: ['order', 'id'],
      });
    }
    if (history.payment && history.payment.orderId !== history.order.id) {
      context.addIssue({
        code: 'custom',
        message: 'Payment must reference the transaction history order.',
        path: ['payment', 'orderId'],
      });
    }
    if (
      history.transaction.paymentId &&
      history.payment?.id !== history.transaction.paymentId
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Transaction history payment must match its transaction.',
        path: ['payment', 'id'],
      });
    }
    if (
      history.receipt &&
      (history.receipt.transactionId !== history.transaction.id ||
        history.receipt.orderId !== history.order.id)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'Receipt must reference the transaction history order and transaction.',
        path: ['receipt'],
      });
    }
  });

export type TransactionHistory = z.infer<typeof TransactionHistorySchema>;
