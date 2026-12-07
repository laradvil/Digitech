import { z } from 'zod';

import { ProductCategorySchema } from './product-category';

export const AddProductCategorySchema = ProductCategorySchema.omit({
  id: true,
  workspaceId: true,
  createdAt: true,
  updatedAt: true,
});
export const PatchProductCategorySchema = AddProductCategorySchema.partial();

export type AddProductCategory = z.infer<typeof AddProductCategorySchema>;
export type PatchProductCategory = z.infer<typeof PatchProductCategorySchema>;
