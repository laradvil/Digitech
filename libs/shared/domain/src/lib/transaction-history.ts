import { z } from 'zod';

import { OrderSchema } from './order';
import { PaymentSchema } from './payment';
import { ReceiptSchema } from './receipt';
import { TransactionSchema } from './transaction';

export const TransactionHistorySchema = z.object({
  transaction: TransactionSchema,
  order: OrderSchema,
  payment: PaymentSchema.optional(),
  receipt: ReceiptSchema.optional(),
});

export type TransactionHistory = z.infer<typeof TransactionHistorySchema>;
