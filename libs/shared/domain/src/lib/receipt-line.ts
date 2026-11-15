import { z } from "zod";

import { MoneySchema } from "./money";

export const ReceiptLineSchema = z
  .object({
    name: z.string().trim().min(1),
    quantity: z.int().positive(),
    unitPrice: MoneySchema,
    subtotal: MoneySchema,
  })
  .refine((line) => line.subtotal === line.unitPrice * line.quantity, {
    message: "Receipt line subtotal must match its unit price and quantity.",
    path: ["subtotal"],
  });

export type ReceiptLien = z.infer<typeof ReceiptLineSchema>;
