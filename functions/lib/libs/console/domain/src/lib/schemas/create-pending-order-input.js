"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreatePendingOrderInputSchema = void 0;
const zod_1 = require("zod");
const id_1 = require("./id");
const money_1 = require("./money");
const order_item_1 = require("./order-item");
exports.CreatePendingOrderInputSchema = zod_1.z.object({
    cashierId: id_1.IdSchema,
    customerName: zod_1.z.string().max(120).optional(),
    items: zod_1.z.array(order_item_1.OrderItemSchema).min(1),
    discount: money_1.MoneySchema.optional(),
});
//# sourceMappingURL=create-pending-order-input.js.map