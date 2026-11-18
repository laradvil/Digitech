import { z } from "zod";

import { ProductCategorySchema } from "./product-category";

export const AddProductCategorySchema = ProductCategorySchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const PatchProductCategorySchema = AddProductCategorySchema.optional();

export type AddProductCategory = z.infer<typeof AddProductCategorySchema>;
export type PatchProductCategory = z.infer<typeof PatchProductCategorySchema>;
