import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { PosIconSchema } from './pos-icon-preset';

export const ProductCategorySchema = z.object({
  id: IdSchema,
  name: z.string().trim().min(1),
  color: z.string(),
  icon: PosIconSchema,
  createdAt: ISODateSchema,
  updatedAt: ISODateSchema,
  code: z.string().uppercase(),
  imageUrl: z.string().optional().default(''),
  active: z.boolean().default(true),
});

export type ProductCategory = z.infer<typeof ProductCategorySchema>;
