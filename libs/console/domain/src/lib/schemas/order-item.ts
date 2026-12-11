import { z } from 'zod';

import { IdSchema } from './id';
import { MoneySchema } from './money';

export const OrderItemSchema = z
  .object({
    productId: IdSchema,
    name: z.string().trim().min(1),
    unitPrice: MoneySchema,
    quantity: z.int().positive(),
    subtotal: MoneySchema,
    note: z.string().trim().max(180).optional(),
  })
  .refine((item) => item.subtotal === item.unitPrice * item.quantity, {
    message: 'Order item subtotal must match its unit price and quantity.',
    path: ['subtotal'],
  });

export type OrderItem = z.infer<typeof OrderItemSchema>;
