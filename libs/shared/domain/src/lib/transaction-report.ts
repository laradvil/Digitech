import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { MoneySchema } from './money';
import { OrderSchema } from './order';
import { PaymentMethodSchema } from './payment-method';
import { TransactionHistorySchema } from './transaction-history';
import { TransactionStatusSchema } from './transaction-status';
import { WorkspaceIdSchema } from './workspace';

/**
 * One report row represents one terminal order outcome. A successful payment
 * is supporting detail, never an additional row, so revenue cannot be counted
 * twice. Canceled orders remain reportable even when no transaction exists.
 */
export const TransactionReportRowSchema = z
  .object({
    workspaceId: WorkspaceIdSchema,
    transactionId: IdSchema.optional(),
    orderId: IdSchema,
    paymentId: IdSchema.optional(),
    receiptId: IdSchema.optional(),
    cashierId: IdSchema,
    cashierName: z.string().trim().min(1).optional(),
    customerName: z.string().trim().min(1).optional(),
    status: TransactionStatusSchema,
    occurredAt: ISODateSchema,
    paymentMethod: PaymentMethodSchema.optional(),
    amount: MoneySchema,
    paidRevenue: MoneySchema,
    canceledAmount: MoneySchema,
  })
  .superRefine((row, context) => {
    const isPaid = row.status === 'SUCCEEDED';
    if (
      isPaid &&
      (row.paidRevenue !== row.amount || row.canceledAmount !== 0)
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Completed rows count the order total once as paid revenue.',
        path: ['paidRevenue'],
      });
    }
    if (
      !isPaid &&
      (row.paidRevenue !== 0 || row.canceledAmount !== row.amount)
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Canceled rows count only the order total as canceled amount.',
        path: ['canceledAmount'],
      });
    }
    if (isPaid && (!row.transactionId || !row.paymentId || !row.paymentMethod)) {
      context.addIssue({
        code: 'custom',
        message: 'Completed rows must reference their successful payment.',
        path: ['paymentId'],
      });
    }
  });

export type TransactionReportRow = z.infer<typeof TransactionReportRowSchema>;

const TransactionReportSourceSchema = TransactionHistorySchema.superRefine(
  (history, context) => {
    const { transaction, order, payment } = history;
    if (transaction.status === 'SUCCEEDED') {
      if (
        payment?.status !== 'SUCCESS' ||
        payment.amountDue !== transaction.total
      ) {
        context.addIssue({
          code: 'custom',
          message:
            'Completed report rows require a successful payment matching the transaction total.',
          path: ['transaction'],
        });
      }
    }
  },
);

/** Project one validated source history record into its single report row. */
export function toTransactionReportRow(
  historyInput: z.input<typeof TransactionReportSourceSchema>,
): TransactionReportRow {
  const history = TransactionReportSourceSchema.parse(historyInput);
  const { transaction, order, payment } = history;
  const isPaid = transaction.status === 'SUCCEEDED';

  return TransactionReportRowSchema.parse({
    workspaceId: history.workspaceId,
    transactionId: transaction.id,
    orderId: order.id,
    paymentId: payment?.id,
    receiptId: transaction.receiptId,
    cashierId: transaction.cashierId,
    cashierName:
      transaction.cashierId === order.cashierId ? order.cashierName : undefined,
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
export function toCanceledOrderReportRow(
  orderInput: z.input<typeof OrderSchema>,
): TransactionReportRow {
  const order = OrderSchema.refine((value) => value.status === 'CANCELED', {
    message: 'Only canceled orders can produce canceled report rows.',
    path: ['status'],
  }).parse(orderInput);

  return TransactionReportRowSchema.parse({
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

export const TransactionReportTotalsSchema = z.object({
  rowCount: z.int().nonnegative(),
  completedCount: z.int().nonnegative(),
  canceledCount: z.int().nonnegative(),
  paidRevenue: MoneySchema,
  canceledAmount: MoneySchema,
});

export type TransactionReportTotals = z.infer<
  typeof TransactionReportTotalsSchema
>;

export const TransactionReportCashierSummarySchema = z.object({
  cashierId: IdSchema,
  cashierName: z.string().trim().min(1).optional(),
  totals: TransactionReportTotalsSchema,
});
export type TransactionReportCashierSummary = z.infer<
  typeof TransactionReportCashierSummarySchema
>;

export const TransactionReportQuerySchema = z
  .object({
    status: TransactionStatusSchema.optional(),
    cashierId: IdSchema.optional(),
    dateFrom: ISODateSchema.optional(),
    dateTo: ISODateSchema.optional(),
    includeCashierSummaries: z.boolean().default(false),
    pageIndex: z.int().nonnegative().default(0),
    pageSize: z
      .union([
        z.literal(10),
        z.literal(25),
        z.literal(50),
        z.literal(100),
      ])
      .default(10),
  })
  .superRefine((query, context) => {
    if (
      query.dateFrom &&
      query.dateTo &&
      Date.parse(query.dateFrom) > Date.parse(query.dateTo)
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Report start date must not be after its end date.',
        path: ['dateFrom'],
      });
    }
  });

export type TransactionReportQueryInput = z.input<
  typeof TransactionReportQuerySchema
>;
export type TransactionReportQuery = z.output<
  typeof TransactionReportQuerySchema
>;

export const TransactionReportResultSchema = z.object({
  items: z.array(TransactionReportRowSchema),
  pageIndex: z.int().nonnegative(),
  pageSize: z.int().positive(),
  total: z.int().nonnegative(),
  totals: TransactionReportTotalsSchema,
  cashierSummaries: z.array(TransactionReportCashierSummarySchema).default([]),
});

export type TransactionReportResult = z.infer<
  typeof TransactionReportResultSchema
>;

const TransactionReportRowsSchema = z
  .array(TransactionReportRowSchema)
  .superRefine((rows, context) => {
    const seenOrderIds = new Set<string>();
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
export function summarizeTransactionReportRows(
  rows: readonly TransactionReportRow[],
): TransactionReportTotals {
  const validatedRows = TransactionReportRowsSchema.parse([...rows]);
  return TransactionReportTotalsSchema.parse({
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
export function summarizeTransactionReportRowsByCashier(
  rows: readonly TransactionReportRow[],
): TransactionReportCashierSummary[] {
  const validatedRows = TransactionReportRowsSchema.parse([...rows]);
  const summaries = new Map<
    string,
    {
      cashierId: string;
      cashierName?: string;
      rowCount: number;
      completedCount: number;
      canceledCount: number;
      paidRevenue: number;
      canceledAmount: number;
    }
  >();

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
    .map((summary) =>
      TransactionReportCashierSummarySchema.parse({
        cashierId: summary.cashierId,
        cashierName: summary.cashierName,
        totals: summary,
      }),
    )
    .sort(
      (left, right) =>
        right.totals.paidRevenue - left.totals.paidRevenue ||
        right.totals.rowCount - left.totals.rowCount ||
        (left.cashierName ?? left.cashierId).localeCompare(
          right.cashierName ?? right.cashierId,
        ),
    );
}
