"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReceiptSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const money_1 = require("./money");
const payment_method_1 = require("./payment-method");
const receipt_line_1 = require("./receipt-line");
exports.ReceiptSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    transactionId: id_1.IdSchema,
    receiptNumber: zod_1.z.string().trim().min(1),
    orderId: id_1.IdSchema,
    storeName: zod_1.z.string().trim().min(1),
    cashierName: zod_1.z.string().trim().min(1),
    customerName: zod_1.z.string().optional(),
    lines: zod_1.z.array(receipt_line_1.ReceiptLineSchema).min(1),
    subtotal: money_1.MoneySchema,
    discount: money_1.MoneySchema,
    tax: money_1.MoneySchema,
    total: money_1.MoneySchema,
    paymentMethod: payment_method_1.PaymentMethodSchema,
    amountPaid: money_1.MoneySchema,
    change: money_1.MoneySchema,
    issuedAt: date_1.ISODateSchema,
})
    .superRefine((receipt, context) => {
    const lineTotal = receipt.lines.reduce((sum, line) => sum + line.subtotal, 0);
    if (lineTotal !== receipt.subtotal) {
        context.addIssue({
            code: 'custom',
            message: 'Receipt subtotal must equal the sum of its line subtotals.',
            path: ['subtotal'],
        });
    }
    if (receipt.total !== receipt.subtotal - receipt.discount + receipt.tax ||
        receipt.discount > receipt.subtotal) {
        context.addIssue({
            code: 'custom',
            message: 'Receipt total must match its subtotal, discount, and tax.',
            path: ['total'],
        });
    }
    if (receipt.change !== Math.max(receipt.amountPaid - receipt.total, 0)) {
        context.addIssue({
            code: 'custom',
            message: 'Receipt change must match the amount paid over the total.',
            path: ['change'],
        });
    }
});
// Posisu Caffee Receipt/Invoice Model
// INV-20261015-0002        15 Oct 2026, 11:08 WITA
// Cashier: Dewi            Customer: Siti
// --------------------------------------------
// Mie Ayam Bakso    1 x 20.000        Rp 20.000
// Ayam Geprek       1 x 22.000        Rp 22.000
// Kopi Susu         1 x 15.000        Rp 15.000
// --------------------------------------------
// Subtotal                            Rp 57.000
// Discount                           -Rp  5.000
// Tax (11%)                           Rp  5.720
// --------------------------------------------
// TOTAL                               Rp 57.720
// QRIS                                Rp 57.720
// Change                              Rp      0
//# sourceMappingURL=receipt.js.map