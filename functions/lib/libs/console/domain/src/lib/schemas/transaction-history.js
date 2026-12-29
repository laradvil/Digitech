"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionHistorySchema = void 0;
const zod_1 = require("zod");
const order_1 = require("./order");
const payment_1 = require("./payment");
const receipt_1 = require("./receipt");
const transaction_1 = require("./transaction");
const workspace_1 = require("./workspace");
exports.TransactionHistorySchema = zod_1.z
    .object({
    workspaceId: workspace_1.WorkspaceIdSchema,
    transaction: transaction_1.TransactionSchema,
    order: order_1.OrderSchema,
    payment: payment_1.PaymentSchema.optional(),
    receipt: receipt_1.ReceiptSchema.optional(),
})
    .superRefine((history, context) => {
    if (history.order.workspaceId !== history.workspaceId) {
        context.addIssue({
            code: 'custom',
            message: 'Order must belong to the transaction history workspace.',
            path: ['order', 'workspaceId'],
        });
    }
    if (history.transaction.workspaceId !== history.workspaceId) {
        context.addIssue({
            code: 'custom',
            message: 'Transaction must belong to the transaction history workspace.',
            path: ['transaction', 'workspaceId'],
        });
    }
    if (history.payment &&
        history.payment.workspaceId !== history.workspaceId) {
        context.addIssue({
            code: 'custom',
            message: 'Payment must belong to the transaction history workspace.',
            path: ['payment', 'workspaceId'],
        });
    }
    if (history.order.id !== history.transaction.orderId) {
        context.addIssue({
            code: 'custom',
            message: 'Transaction history order must match its transaction.',
            path: ['order', 'id'],
        });
    }
    if (history.payment && history.payment.orderId !== history.order.id) {
        context.addIssue({
            code: 'custom',
            message: 'Payment must reference the transaction history order.',
            path: ['payment', 'orderId'],
        });
    }
    if (history.transaction.paymentId &&
        history.payment?.id !== history.transaction.paymentId) {
        context.addIssue({
            code: 'custom',
            message: 'Transaction history payment must match its transaction.',
            path: ['payment', 'id'],
        });
    }
    if (history.receipt &&
        (history.receipt.transactionId !== history.transaction.id ||
            history.receipt.orderId !== history.order.id)) {
        context.addIssue({
            code: 'custom',
            message: 'Receipt must reference the transaction history order and transaction.',
            path: ['receipt'],
        });
    }
});
//# sourceMappingURL=transaction-history.js.map