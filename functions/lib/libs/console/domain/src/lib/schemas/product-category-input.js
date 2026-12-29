"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PatchProductCategorySchema = exports.AddProductCategorySchema = void 0;
const product_category_1 = require("./product-category");
exports.AddProductCategorySchema = product_category_1.ProductCategorySchema.omit({
    id: true,
    workspaceId: true,
    createdAt: true,
    updatedAt: true,
});
exports.PatchProductCategorySchema = exports.AddProductCategorySchema.partial();
//# sourceMappingURL=product-category-input.js.map