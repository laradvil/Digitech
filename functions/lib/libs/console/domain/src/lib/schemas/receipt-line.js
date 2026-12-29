"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReceiptLineSchema = void 0;
const zod_1 = require("zod");
const money_1 = require("./money");
exports.ReceiptLineSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(1),
    quantity: zod_1.z.int().positive(),
    unitPrice: money_1.MoneySchema,
    subtotal: money_1.MoneySchema,
})
    .refine((line) => line.subtotal === line.unitPrice * line.quantity, {
    message: 'Receipt line subtotal must match its unit price and quantity.',
    path: ['subtotal'],
});
//# sourceMappingURL=receipt-line.js.map