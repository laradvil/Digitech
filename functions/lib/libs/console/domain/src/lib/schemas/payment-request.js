"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentRequestSchema = void 0;
const zod_1 = require("zod");
const id_1 = require("./id");
const money_1 = require("./money");
const PaymentRequestBaseSchema = zod_1.z.object({
    orderId: id_1.IdSchema,
    requestId: zod_1.z.uuid(),
    amountTendered: money_1.MoneySchema,
});
const QrisPaymentRequestSchema = zod_1.z.union([
    PaymentRequestBaseSchema.extend({
        method: zod_1.z.literal('QRIS'),
        offlinePaymentVerified: zod_1.z.literal(true),
    }),
    PaymentRequestBaseSchema.extend({
        method: zod_1.z.literal('QRIS'),
        qrPayload: zod_1.z.string().trim().min(1).max(2048),
        staticQrAttested: zod_1.z.boolean(),
    }),
]);
exports.PaymentRequestSchema = zod_1.z.union([
    PaymentRequestBaseSchema.extend({
        method: zod_1.z.literal('CASH'),
    }),
    PaymentRequestBaseSchema.extend({
        method: zod_1.z.literal('CARD'),
    }),
    PaymentRequestBaseSchema.extend({
        method: zod_1.z.literal('E_WALLET'),
    }),
    QrisPaymentRequestSchema,
]);
//# sourceMappingURL=payment-request.js.map