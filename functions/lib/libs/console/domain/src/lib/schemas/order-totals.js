"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderTotalsSchema = exports.DEFAULT_TAX_RATE_PERCENT = void 0;
exports.calculateOrderTotals = calculateOrderTotals;
const zod_1 = require("zod");
const money_1 = require("./money");
// Change this one number (or load it from app settings later).
// Use 0 if the business doesn't charge tax.
exports.DEFAULT_TAX_RATE_PERCENT = 0;
exports.OrderTotalsSchema = zod_1.z.object({
    subtotal: money_1.MoneySchema, // before discount and tax
    discount: money_1.MoneySchema, // after clamping to [0, subtotal]
    taxRatePercent: zod_1.z.number(), // snapshot of the rate used, e.g. 11
    tax: money_1.MoneySchema, // on (subtotal - discount), rounded once
    total: money_1.MoneySchema, // subtotal - discount + tax
});
function calculateOrderTotals(lines, discount = 0, taxRatePercent = exports.DEFAULT_TAX_RATE_PERCENT) {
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
//# sourceMappingURL=order-totals.js.map