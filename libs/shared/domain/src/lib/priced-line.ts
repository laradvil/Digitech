import { z } from 'zod';

import { MoneySchema } from './money';

export const PricedLineSchema = z.object({
  unitPrice: MoneySchema,
  quantity: z.number(),
});

export type PricedLine = z.infer<typeof PricedLineSchema>;
