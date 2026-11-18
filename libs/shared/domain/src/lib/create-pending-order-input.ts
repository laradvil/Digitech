import { z } from 'zod';

import { IdSchema } from './id';
import { MoneySchema } from './money';
import { OrderItemSchema } from './order-item';

export const CreatePendingOrderInputSchema = z.object({
  cashierId: IdSchema,
  customerName: z.string().max(120).optional(),
  items: z.array(OrderItemSchema).min(1),
  discount: MoneySchema.optional(),
});

export type CreatePendingOrderInput = z.infer<
  typeof CreatePendingOrderInputSchema
>;
