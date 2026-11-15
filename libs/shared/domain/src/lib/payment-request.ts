import { z } from "zod";

import { IdSchema } from "./id";
import { MoneySchema } from "./money";
import { PaymentMethodSchema } from "./payment-method";

export const PaymentRequestSchema = z.object({
  orderId: IdSchema,
  cashierId: IdSchema,
  method: PaymentMethodSchema,
  amountTendered: MoneySchema,
});

export type PaymentRequest = z.infer<typeof PaymentRequestSchema>;
