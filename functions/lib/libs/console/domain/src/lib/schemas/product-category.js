"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductCategoryQuerySchema = exports.PaginatedProductCategorySchema = exports.ProductCategoryVisibilitySchema = exports.ProductCategorySchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const paging_1 = require("./paging");
const pos_icon_preset_1 = require("./pos-icon-preset");
const query_1 = require("./query");
const workspace_1 = require("./workspace");
exports.ProductCategorySchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    name: zod_1.z.string().trim().min(1),
    color: zod_1.z.string(),
    icon: pos_icon_preset_1.PosIconSchema,
    createdAt: date_1.ISODateSchema,
    updatedAt: date_1.ISODateSchema,
    code: zod_1.z.string().uppercase(),
    imagePath: zod_1.z.string().trim().min(1).or(zod_1.z.literal('')).default(''),
    /** @deprecated Use imagePath for stored references; retained during migration. */
    imageUrl: zod_1.z.string().optional().default(''),
    active: zod_1.z.boolean().default(true),
});
exports.ProductCategoryVisibilitySchema = zod_1.z.enum([
    'all',
    'active',
    'no-image',
    'with-image',
]);
exports.PaginatedProductCategorySchema = (0, paging_1.makePaginatedSchema)(exports.ProductCategorySchema);
exports.ProductCategoryQuerySchema = query_1.QuerySchema.extend({
    visibility: exports.ProductCategoryVisibilitySchema.default('all'),
});
//# sourceMappingURL=product-category.js.map