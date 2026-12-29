"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentCompletionSchema = void 0;
const zod_1 = require("zod");
const order_1 = require("./order");
const payment_1 = require("./payment");
const receipt_1 = require("./receipt");
const transaction_1 = require("./transaction");
exports.PaymentCompletionSchema = zod_1.z
    .object({
    order: order_1.OrderSchema,
    payment: payment_1.PaymentSchema,
    transaction: transaction_1.TransactionSchema,
    receipt: receipt_1.ReceiptSchema,
})
    .strict();
//# sourceMappingURL=payment-completion.js.map