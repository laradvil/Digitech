"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const money_1 = require("./money");
const payment_method_1 = require("./payment-method");
const workspace_1 = require("./workspace");
exports.PaymentSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    requestId: zod_1.z.uuid().optional(),
    orderId: id_1.IdSchema,
    method: payment_method_1.PaymentMethodSchema,
    amountDue: money_1.MoneySchema,
    amountPaid: money_1.MoneySchema,
    change: money_1.MoneySchema,
    status: zod_1.z.enum(['PENDING', 'SUCCESS', 'FAILED']),
    paidAt: date_1.ISODateSchema.optional(),
    failureReason: zod_1.z.string().trim().min(1).optional(),
})
    .superRefine((payment, context) => {
    const expectedChange = payment.status === 'SUCCESS'
        ? Math.max(payment.amountPaid - payment.amountDue, 0)
        : 0;
    if (payment.change !== expectedChange) {
        context.addIssue({
            code: 'custom',
            message: 'Payment change must match the amount paid over the amount due.',
            path: ['change'],
        });
    }
    if (payment.status === 'SUCCESS' && !payment.paidAt) {
        context.addIssue({
            code: 'custom',
            message: 'Successful payments must include a payment timestamp.',
            path: ['paidAt'],
        });
    }
    if (payment.status === 'FAILED' && !payment.failureReason) {
        context.addIssue({
            code: 'custom',
            message: 'Failed payments must include a failure reason.',
            path: ['failureReason'],
        });
    }
});
//# sourceMappingURL=payment.js.map