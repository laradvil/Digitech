"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PatchProductSchema = exports.AddProductSchema = exports.ProductStatsSchema = exports.PaginatedProductSchema = exports.ProductQuerySchema = exports.ProductVisibilityFilterSchema = exports.OrderableProductSearchSchema = exports.ProductSchema = void 0;
const utils_1 = require("@shared/utils");
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const money_1 = require("./money");
const paging_1 = require("./paging");
const query_1 = require("./query");
const workspace_1 = require("./workspace");
exports.ProductSchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    categoryIds: zod_1.z.array(zod_1.z.string()),
    name: zod_1.z.string().trim().min(1),
    sku: zod_1.z.string().toUpperCase().min(1),
    description: zod_1.z.string().optional(),
    station: zod_1.z.string().optional(),
    cost: money_1.MoneySchema,
    price: money_1.MoneySchema,
    stock: zod_1.z.int().nonnegative(),
    isActive: zod_1.z.boolean(),
    imagePath: zod_1.z.string().trim().min(1).or(zod_1.z.literal('')).default(''),
    /** @deprecated Use imagePath for stored references; retained during migration. */
    imageUrl: zod_1.z.string().optional(),
    createdAt: date_1.ISODateSchema.default(utils_1.TimeUtil.toUTCNoMs(new Date())),
    updatedAt: date_1.ISODateSchema.default(utils_1.TimeUtil.toUTCNoMs(new Date())),
    tags: zod_1.z.array(zod_1.z.string()).optional(),
});
exports.OrderableProductSearchSchema = zod_1.z.string().trim().max(120);
/*
 * @deprecated this should be in product schema
 */
exports.ProductVisibilityFilterSchema = zod_1.z.enum([
    'all',
    'active',
    'hidden',
]);
exports.ProductQuerySchema = query_1.QuerySchema.extend({
    categoryIds: zod_1.z.array(id_1.IdSchema).default([]),
    visibility: exports.ProductVisibilityFilterSchema.default('all'),
});
/** GET /api/products?... */
exports.PaginatedProductSchema = (0, paging_1.makePaginatedSchema)(exports.ProductSchema);
/** GET /api/products/stats  */
exports.ProductStatsSchema = zod_1.z.object({
    total: zod_1.z.int().nonnegative(),
    active: zod_1.z.int().nonnegative(),
    hidden: zod_1.z.int().nonnegative(),
});
exports.AddProductSchema = exports.ProductSchema.omit({
    id: true,
    workspaceId: true,
    createdAt: true,
    updatedAt: true,
});
exports.PatchProductSchema = exports.AddProductSchema.partial();
//# sourceMappingURL=product.js.map