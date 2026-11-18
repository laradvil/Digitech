import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { MoneySchema } from './money';

export const ProductSchema = z.object({
  id: IdSchema,
  categoryId: IdSchema,
  name: z.string().trim().min(1),
  price: MoneySchema,
  stock: z.int().nonnegative(),
  isActive: z.boolean(),
  createdAt: ISODateSchema,
  updatedAt: ISODateSchema,
});

export type Product = z.infer<typeof ProductSchema>;
