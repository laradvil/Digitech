"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const money_1 = require("./money");
const transaction_status_1 = require("./transaction-status");
const workspace_1 = require("./workspace");
exports.TransactionSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    orderId: id_1.IdSchema,
    paymentId: id_1.IdSchema.optional(),
    status: transaction_status_1.TransactionStatusSchema,
    total: money_1.MoneySchema,
    receiptId: id_1.IdSchema.optional(),
    cashierId: id_1.IdSchema,
    completedAt: date_1.ISODateSchema,
    cancelReason: zod_1.z.string().optional(),
})
    .superRefine((transaction, context) => {
    if (transaction.status === 'CANCELED' &&
        !transaction.cancelReason?.trim()) {
        context.addIssue({
            code: 'custom',
            message: 'Canceled transactions must include a cancellation reason.',
            path: ['cancelReason'],
        });
    }
});
//# sourceMappingURL=transaction.js.map