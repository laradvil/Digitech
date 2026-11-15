import { z } from "zod";

import { IdSchema } from "./id";
import { MoneySchema } from "./money";

export const ProductInputSchema = z.object({
  categoryId: IdSchema,
  name: z.string().trim().min(1).max(100),
  price: MoneySchema,
  stock: z.int().nonnegative(),
  isActive: z.boolean(),
});

export type ProductInput = z.infer<typeof ProductInputSchema>;
