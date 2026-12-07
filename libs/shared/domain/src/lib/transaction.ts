import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { MoneySchema } from './money';
import { TransactionStatusSchema } from './transaction-status';
import { WorkspaceIdSchema } from './workspace';

export const TransactionSchema = z
  .object({
    id: IdSchema,
    workspaceId: WorkspaceIdSchema,
    orderId: IdSchema,
    paymentId: IdSchema.optional(),
    status: TransactionStatusSchema,
    total: MoneySchema,
    receiptId: IdSchema.optional(),
    cashierId: IdSchema,
    completedAt: ISODateSchema,
    cancelReason: z.string().optional(),
  })
  .superRefine((transaction, context) => {
    if (
      transaction.status === 'CANCELED' &&
      !transaction.cancelReason?.trim()
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Canceled transactions must include a cancellation reason.',
        path: ['cancelReason'],
      });
    }
  });

export type Transaction = z.infer<typeof TransactionSchema>;
