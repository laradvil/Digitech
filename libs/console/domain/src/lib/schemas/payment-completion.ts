import { z } from 'zod';

import { OrderSchema } from './order';
import { PaymentSchema } from './payment';
import { ReceiptSchema } from './receipt';
import { TransactionSchema } from './transaction';

export const PaymentCompletionSchema = z
  .object({
    order: OrderSchema,
    payment: PaymentSchema,
    transaction: TransactionSchema,
    receipt: ReceiptSchema,
  })
  .strict();

export type PaymentCompletion = z.infer<typeof PaymentCompletionSchema>;
