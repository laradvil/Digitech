"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionReportResultSchema = exports.TransactionReportQuerySchema = exports.TransactionReportCashierSummarySchema = exports.TransactionReportTotalsSchema = exports.TransactionReportRowSchema = void 0;
exports.toTransactionReportRow = toTransactionReportRow;
exports.toCanceledOrderReportRow = toCanceledOrderReportRow;
exports.summarizeTransactionReportRows = summarizeTransactionReportRows;
exports.summarizeTransactionReportRowsByCashier = summarizeTransactionReportRowsByCashier;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const money_1 = require("./money");
const order_1 = require("./order");
const payment_method_1 = require("./payment-method");
const transaction_history_1 = require("./transaction-history");
const transaction_status_1 = require("./transaction-status");
const workspace_1 = require("./workspace");
/**
 * One report row represents one terminal order outcome. A successful payment
 * is supporting detail, never an additional row, so revenue cannot be counted
 * twice. Canceled orders remain reportable even when no transaction exists.
 */
exports.TransactionReportRowSchema = zod_1.z
    .object({
    workspaceId: workspace_1.WorkspaceIdSchema,
    transactionId: id_1.IdSchema.optional(),
    orderId: id_1.IdSchema,
    paymentId: id_1.IdSchema.optional(),
    receiptId: id_1.IdSchema.optional(),
    cashierId: id_1.IdSchema,
    cashierName: zod_1.z.string().trim().min(1).optional(),
    customerName: zod_1.z.string().trim().min(1).optional(),
    status: transaction_status_1.TransactionStatusSchema,
    occurredAt: date_1.ISODateSchema,
    paymentMethod: payment_method_1.PaymentMethodSchema.optional(),
    amount: money_1.MoneySchema,
    paidRevenue: money_1.MoneySchema,
    canceledAmount: money_1.MoneySchema,
})
    .superRefine((row, context) => {
    const isPaid = row.status === 'SUCCEEDED';
    if (isPaid &&
        (row.paidRevenue !== row.amount || row.canceledAmount !== 0)) {
        context.addIssue({
            code: 'custom',
            message: 'Completed rows count the order total once as paid revenue.',
            path: ['paidRevenue'],
        });
    }
    if (!isPaid &&
        (row.paidRevenue !== 0 || row.canceledAmount !== row.amount)) {
        context.addIssue({
            code: 'custom',
            message: 'Canceled rows count only the order total as canceled amount.',
            path: ['canceledAmount'],
        });
    }
    if (isPaid &&
        (!row.transactionId || !row.paymentId || !row.paymentMethod)) {
        context.addIssue({
            code: 'custom',
            message: 'Completed rows must reference their successful payment.',
            path: ['paymentId'],
        });
    }
});
const TransactionReportSourceSchema = transaction_history_1.TransactionHistorySchema.superRefine((history, context) => {
    const { transaction, order, payment } = history;
    if (transaction.status === 'SUCCEEDED') {
        if (payment?.status !== 'SUCCESS' ||
            payment.amountDue !== transaction.total) {
            context.addIssue({
                code: 'custom',
                message: 'Completed report rows require a successful payment matching the transaction total.',
                path: ['transaction'],
            });
        }
    }
});
/** Project one validated source history record into its single report row. */
function toTransactionReportRow(historyInput) {
    const history = TransactionReportSourceSchema.parse(historyInput);
    const { transaction, order, payment } = history;
    const isPaid = transaction.status === 'SUCCEEDED';
    return exports.TransactionReportRowSchema.parse({
        workspaceId: history.workspaceId,
        transactionId: transaction.id,
        orderId: order.id,
        paymentId: payment?.id,
        receiptId: transaction.receiptId,
        cashierId: transaction.cashierId,
        cashierName: transaction.cashierId === order.cashierId ? order.cashierName : undefined,
        customerName: order.customerName,
        status: transaction.status,
        occurredAt: transaction.completedAt,
        paymentMethod: payment?.method,
        amount: transaction.total,
        paidRevenue: isPaid ? transaction.total : 0,
        canceledAmount: isPaid ? 0 : transaction.total,
    });
}
/** Create a canceled report row when cancellation has no transaction record. */
function toCanceledOrderReportRow(orderInput) {
    const order = order_1.OrderSchema.refine((value) => value.status === 'CANCELED', {
        message: 'Only canceled orders can produce canceled report rows.',
        path: ['status'],
    }).parse(orderInput);
    return exports.TransactionReportRowSchema.parse({
        workspaceId: order.workspaceId,
        orderId: order.id,
        cashierId: order.cashierId,
        cashierName: order.cashierName,
        customerName: order.customerName,
        status: 'CANCELED',
        occurredAt: order.updatedAt,
        amount: order.total,
        paidRevenue: 0,
        canceledAmount: order.total,
    });
}
exports.TransactionReportTotalsSchema = zod_1.z.object({
    rowCount: zod_1.z.int().nonnegative(),
    completedCount: zod_1.z.int().nonnegative(),
    canceledCount: zod_1.z.int().nonnegative(),
    paidRevenue: money_1.MoneySchema,
    canceledAmount: money_1.MoneySchema,
});
exports.TransactionReportCashierSummarySchema = zod_1.z.object({
    cashierId: id_1.IdSchema,
    cashierName: zod_1.z.string().trim().min(1).optional(),
    totals: exports.TransactionReportTotalsSchema,
});
exports.TransactionReportQuerySchema = zod_1.z
    .object({
    status: transaction_status_1.TransactionStatusSchema.optional(),
    cashierId: id_1.IdSchema.optional(),
    dateFrom: date_1.ISODateSchema.optional(),
    dateTo: date_1.ISODateSchema.optional(),
    includeCashierSummaries: zod_1.z.boolean().default(false),
    pageIndex: zod_1.z.int().nonnegative().default(0),
    pageSize: zod_1.z
        .union([zod_1.z.literal(10), zod_1.z.literal(25), zod_1.z.literal(50), zod_1.z.literal(100)])
        .default(10),
})
    .superRefine((query, context) => {
    if (query.dateFrom &&
        query.dateTo &&
        Date.parse(query.dateFrom) > Date.parse(query.dateTo)) {
        context.addIssue({
            code: 'custom',
            message: 'Report start date must not be after its end date.',
            path: ['dateFrom'],
        });
    }
});
exports.TransactionReportResultSchema = zod_1.z.object({
    items: zod_1.z.array(exports.TransactionReportRowSchema),
    pageIndex: zod_1.z.int().nonnegative(),
    pageSize: zod_1.z.int().positive(),
    total: zod_1.z.int().nonnegative(),
    totals: exports.TransactionReportTotalsSchema,
    cashierSummaries: zod_1.z.array(exports.TransactionReportCashierSummarySchema).default([]),
});
const TransactionReportRowsSchema = zod_1.z
    .array(exports.TransactionReportRowSchema)
    .superRefine((rows, context) => {
    const seenOrderIds = new Set();
    rows.forEach((row, index) => {
        if (seenOrderIds.has(row.orderId)) {
            context.addIssue({
                code: 'custom',
                message: 'An order may appear only once in report rows.',
                path: [index, 'orderId'],
            });
        }
        seenOrderIds.add(row.orderId);
    });
});
/** Totals are computed over report rows; the payment table is never summed. */
function summarizeTransactionReportRows(rows) {
    const validatedRows = TransactionReportRowsSchema.parse([...rows]);
    return exports.TransactionReportTotalsSchema.parse({
        rowCount: validatedRows.length,
        completedCount: validatedRows.filter((row) => row.status === 'SUCCEEDED')
            .length,
        canceledCount: validatedRows.filter((row) => row.status === 'CANCELED')
            .length,
        paidRevenue: validatedRows.reduce((sum, row) => sum + row.paidRevenue, 0),
        canceledAmount: validatedRows.reduce((sum, row) => sum + row.canceledAmount, 0),
    });
}
/** Aggregate the already authorized, date-scoped report rows per cashier. */
function summarizeTransactionReportRowsByCashier(rows) {
    const validatedRows = TransactionReportRowsSchema.parse([...rows]);
    const summaries = new Map();
    for (const row of validatedRows) {
        const summary = summaries.get(row.cashierId) ?? {
            cashierId: row.cashierId,
            cashierName: row.cashierName,
            rowCount: 0,
            completedCount: 0,
            canceledCount: 0,
            paidRevenue: 0,
            canceledAmount: 0,
        };
        if (!summary.cashierName && row.cashierName) {
            summary.cashierName = row.cashierName;
        }
        summary.rowCount += 1;
        summary.completedCount += Number(row.status === 'SUCCEEDED');
        summary.canceledCount += Number(row.status === 'CANCELED');
        summary.paidRevenue += row.paidRevenue;
        summary.canceledAmount += row.canceledAmount;
        summaries.set(row.cashierId, summary);
    }
    return [...summaries.values()]
        .map((summary) => exports.TransactionReportCashierSummarySchema.parse({
        cashierId: summary.cashierId,
        cashierName: summary.cashierName,
        totals: summary,
    }))
        .sort((left, right) => right.totals.paidRevenue - left.totals.paidRevenue ||
        right.totals.rowCount - left.totals.rowCount ||
        (left.cashierName ?? left.cashierId).localeCompare(right.cashierName ?? right.cashierId));
}
//# sourceMappingURL=transaction-report.js.map