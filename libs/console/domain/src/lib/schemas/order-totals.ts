import { z } from 'zod';

import { Money, MoneySchema } from './money';
import { PricedLine } from './priced-line';

// Change this one number (or load it from app settings later).
// Use 0 if the business doesn't charge tax.
export const DEFAULT_TAX_RATE_PERCENT = 0;

export const OrderTotalsSchema = z.object({
  subtotal: MoneySchema, // before discount and tax
  discount: MoneySchema, // after clamping to [0, subtotal]
  taxRatePercent: z.number().nonnegative(), // snapshot of the rate used, e.g. 11
  tax: MoneySchema, // on (subtotal - discount), rounded once
  total: MoneySchema, // subtotal - discount + tax
});

export type OrderTotals = z.infer<typeof OrderTotalsSchema>;

export function calculateOrderTotals(
  lines: PricedLine[],
  discount: Money = 0,
  taxRatePercent: number = DEFAULT_TAX_RATE_PERCENT,
): OrderTotals {
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

  // A discount can't be negative or bigger than the subtotal.
  const safeDiscount = Math.min(Math.max(discount, 0), subtotal);
  const taxableAmount = subtotal - safeDiscount;

  // Multiply by the percent first, divide by 100 last, round once.
  // Keeping the rate as a percent (11, not 0.11) avoids float noise like 0.11 * 3150.
  const tax = Math.round((taxableAmount * Math.max(taxRatePercent, 0)) / 100);
  return {
    subtotal,
    discount: safeDiscount,
    taxRatePercent,
    tax,
    total: taxableAmount + tax,
  };
}

// Example (matches ord-002 in the mock data):
// calculateOrderTotals(
//   [
//     { unitPrice: 20000, quantity: 1 },
//     { unitPrice: 22000, quantity: 1 },
//     { unitPrice: 15000, quantity: 1 },
//   ],
//   5000,
// );
//
// -> {
//   subtotal: 57000,
//   discount: 5000,
//   taxRatePercent: 11,
//   tax: 5720,
//   total: 57720
// }
