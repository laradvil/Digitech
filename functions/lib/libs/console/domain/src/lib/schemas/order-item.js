"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderItemSchema = void 0;
const zod_1 = require("zod");
const id_1 = require("./id");
const money_1 = require("./money");
exports.OrderItemSchema = zod_1.z
    .object({
    productId: id_1.IdSchema,
    name: zod_1.z.string().trim().min(1),
    unitPrice: money_1.MoneySchema,
    quantity: zod_1.z.int().positive(),
    subtotal: money_1.MoneySchema,
    note: zod_1.z.string().trim().max(180).optional(),
})
    .refine((item) => item.subtotal === item.unitPrice * item.quantity, {
    message: 'Order item subtotal must match its unit price and quantity.',
    path: ['subtotal'],
});
//# sourceMappingURL=order-item.js.map