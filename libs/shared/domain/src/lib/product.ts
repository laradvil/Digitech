import { TimeUtil } from '@lib/shared-utils';
import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { MoneySchema } from './money';
import { makePaginatedSchema } from './paging';
import { QuerySchema } from './query';
import { VisibilityFilterSchema } from './ui/view';
import { WorkspaceIdSchema } from './workspace';

export const ProductSchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema.optional(),
  categoryIds: z.array(z.string()),
  name: z.string().trim().min(1),
  sku: z.string().toUpperCase().min(1),
  description: z.string().optional(),
  station: z.string().optional(),
  cost: MoneySchema,
  price: MoneySchema,
  stock: z.int().nonnegative(),
  isActive: z.boolean(),
  imagePath: z.string().trim().min(1).or(z.literal('')).default(''),
  /** @deprecated Use imagePath for stored references; retained during migration. */
  imageUrl: z.string().optional(),
  createdAt: ISODateSchema.default(TimeUtil.toUTCNoMs(new Date())),
  updatedAt: ISODateSchema.default(TimeUtil.toUTCNoMs(new Date())),
  tags: z.array(z.string()).optional(),
});

export type Product = z.infer<typeof ProductSchema>;

export const OrderableProductSearchSchema = z.string().trim().max(120);

export type OrderableProductSearch = z.infer<
  typeof OrderableProductSearchSchema
>;

export const ProductQuerySchema = QuerySchema.extend({
  categoryIds: z.array(IdSchema).default([]),
  visibility: VisibilityFilterSchema.default('all'),
});

export type ProductQuery = z.infer<typeof ProductQuerySchema>;

/** GET /api/products?... */
export const PaginatedProductSchema = makePaginatedSchema(ProductSchema);

export type PaginatedProduct = z.infer<typeof PaginatedProductSchema>;

/** GET /api/products/stats  */
export const ProductStatsSchema = z.object({
  total: z.int().nonnegative(),
  active: z.int().nonnegative(),
  hidden: z.int().nonnegative(),
});

export type ProductStats = z.infer<typeof ProductStatsSchema>;

export const AddProductSchema = ProductSchema.omit({
  id: true,
  workspaceId: true,
  createdAt: true,
  updatedAt: true,
});
export const PatchProductSchema = AddProductSchema.partial();
export type AddProduct = z.infer<typeof AddProductSchema>;
export type PatchProduct = z.infer<typeof PatchProductSchema>;
