import { TimeUtil } from '@lib/shared-utils';
import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { MoneySchema } from './money';
import { makePaginatedSchema } from './paging';
import { VisibilityFilterSchema } from './ui/view';

export const ProductSchema = z.object({
  id: IdSchema,
  categoryIds: z.array(z.string()),
  name: z.string().trim().min(1),
  sku: z.string().uppercase().min(1),
  description: z.string().optional(),
  station: z.string().optional(),
  cost: MoneySchema,
  price: MoneySchema,
  stock: z.int().nonnegative(),
  isActive: z.boolean(),
  imageUrl: z.string().optional(),
  createdAt: ISODateSchema.default(TimeUtil.toUTCNoMs(new Date())),
  updatedAt: ISODateSchema.default(TimeUtil.toUTCNoMs(new Date())),
  taxRate: MoneySchema.optional().default(0),
  tags: z.array(z.string()).optional(),
});

export type Product = z.infer<typeof ProductSchema>;

export const ProductQuerySchema = z
  .object({
    search: z.string().trim().toLowerCase().default(''),
    categoryIds: z.array(IdSchema).default([]),
    visibility: VisibilityFilterSchema.default('all'),
    pageIndex: z.int().nonnegative().default(0),
    pageSize: z.int().nonnegative().default(5),
    sort: z.string().default('createdAt'),
  })
  .readonly();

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
  createdAt: true,
  updatedAt: true,
});
export const PatchProductSchema = AddProductSchema.partial();
export type AddProduct = z.infer<typeof AddProductSchema>;
export type PatchProduct = z.infer<typeof PatchProductSchema>;

export const PRODUCT_API_URL = '/api/products';
