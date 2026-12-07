import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { makePaginatedSchema } from './paging';
import { PosIconSchema } from './pos-icon-preset';
import { QuerySchema } from './query';
import { WorkspaceIdSchema } from './workspace';

export const ProductCategorySchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema.optional(),
  name: z.string().trim().min(1),
  color: z.string(),
  icon: PosIconSchema,
  createdAt: ISODateSchema,
  updatedAt: ISODateSchema,
  code: z.string().uppercase(),
  imagePath: z.string().trim().min(1).or(z.literal('')).default(''),
  /** @deprecated Use imagePath for stored references; retained during migration. */
  imageUrl: z.string().optional().default(''),
  active: z.boolean().default(true),
});

export type ProductCategory = z.infer<typeof ProductCategorySchema>;

export const ProductCategoryVisibilitySchema = z.enum([
  'all',
  'active',
  'no-image',
  'with-image',
]);

export type ProductCategoryVisibility = z.infer<
  typeof ProductCategoryVisibilitySchema
>;

export const PaginatedProductCategorySchema = makePaginatedSchema(
  ProductCategorySchema,
);

export const ProductCategoryQuerySchema = QuerySchema.extend({
  visibility: ProductCategoryVisibilitySchema.default('all'),
});

export type ProductCategoryQuery = z.infer<typeof ProductCategoryQuerySchema>;
