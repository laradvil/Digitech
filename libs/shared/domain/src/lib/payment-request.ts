import { z } from 'zod';

import { IdSchema } from './id';
import { MoneySchema } from './money';

const PaymentRequestBaseSchema = z.object({
  orderId: IdSchema,
  requestId: z.uuid(),
  amountTendered: MoneySchema,
});

const QrisPaymentRequestSchema = z.union([
  PaymentRequestBaseSchema.extend({
    method: z.literal('QRIS'),
    offlinePaymentVerified: z.literal(true),
  }),
  PaymentRequestBaseSchema.extend({
    method: z.literal('QRIS'),
    qrPayload: z.string().trim().min(1).max(2048),
    staticQrAttested: z.boolean(),
  }),
]);

export const PaymentRequestSchema = z.union([
  PaymentRequestBaseSchema.extend({
    method: z.literal('CASH'),
  }),
  PaymentRequestBaseSchema.extend({
    method: z.literal('CARD'),
  }),
  PaymentRequestBaseSchema.extend({
    method: z.literal('E_WALLET'),
  }),
  QrisPaymentRequestSchema,
]);

export type PaymentRequest = z.infer<typeof PaymentRequestSchema>;
