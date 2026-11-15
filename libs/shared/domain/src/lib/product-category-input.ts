import { z } from "zod";

import { ProductCategorySchema } from "./product-category";

export const ProductCategoryInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: ProductCategorySchema.shape.color,
  icon: ProductCategorySchema.shape.icon,
});

export type ProductCategoryInput = z.infer<typeof ProductCategoryInputSchema>;
