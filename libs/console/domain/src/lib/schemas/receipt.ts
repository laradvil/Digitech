import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { MoneySchema } from './money';
import { DEFAULT_TAX_RATE_PERCENT } from './order-totals';
import { PaymentMethodSchema } from './payment-method';
import { ReceiptLineSchema } from './receipt-line';

export const ReceiptSchema = z
  .object({
    id: IdSchema,
    transactionId: IdSchema,
    receiptNumber: z.string().trim().min(1),
    orderId: IdSchema,
    storeName: z.string().trim().min(1),
    cashierName: z.string().trim().min(1),
    customerName: z.string().optional(),
    lines: z.array(ReceiptLineSchema).min(1),
    subtotal: MoneySchema,
    discount: MoneySchema,
    tax: MoneySchema,
    taxRatePercent: z.number().nonnegative().default(DEFAULT_TAX_RATE_PERCENT),
    total: MoneySchema,
    paymentMethod: PaymentMethodSchema,
    amountPaid: MoneySchema,
    change: MoneySchema,
    issuedAt: ISODateSchema,
  })
  .superRefine((receipt, context) => {
    const lineTotal = receipt.lines.reduce(
      (sum, line) => sum + line.subtotal,
      0,
    );
    if (lineTotal !== receipt.subtotal) {
      context.addIssue({
        code: 'custom',
        message: 'Receipt subtotal must equal the sum of its line subtotals.',
        path: ['subtotal'],
      });
    }
    if (receipt.discount <= receipt.subtotal) {
      const expectedTax = Math.round(
        ((receipt.subtotal - receipt.discount) *
          Math.max(receipt.taxRatePercent, 0)) /
          100,
      );
      if (receipt.tax !== expectedTax) {
        context.addIssue({
          code: 'custom',
          message:
            'Receipt tax must equal the taxable amount at the saved tax rate.',
          path: ['tax'],
        });
      }
    }
    if (
      receipt.total !== receipt.subtotal - receipt.discount + receipt.tax ||
      receipt.discount > receipt.subtotal
    ) {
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

export type Receipt = z.infer<typeof ReceiptSchema>;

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
