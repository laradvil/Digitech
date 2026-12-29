"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductInputSchema = void 0;
const zod_1 = require("zod");
const id_1 = require("./id");
const money_1 = require("./money");
exports.ProductInputSchema = zod_1.z.object({
    categoryId: id_1.IdSchema,
    name: zod_1.z.string().trim().min(1).max(100),
    price: money_1.MoneySchema,
    stock: zod_1.z.int().nonnegative(),
    isActive: zod_1.z.boolean(),
});
//# sourceMappingURL=product-input.js.map