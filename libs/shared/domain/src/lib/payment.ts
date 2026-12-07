import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { MoneySchema } from './money';
import { PaymentMethodSchema } from './payment-method';
import { WorkspaceIdSchema } from './workspace';

export const PaymentSchema = z
  .object({
    id: IdSchema,
    workspaceId: WorkspaceIdSchema,
    requestId: z.uuid().optional(),
    orderId: IdSchema,
    method: PaymentMethodSchema,
    amountDue: MoneySchema,
    amountPaid: MoneySchema,
    change: MoneySchema,
    status: z.enum(['PENDING', 'SUCCESS', 'FAILED']),
    paidAt: ISODateSchema.optional(),
    failureReason: z.string().trim().min(1).optional(),
  })
  .superRefine((payment, context) => {
    const expectedChange =
      payment.status === 'SUCCESS'
        ? Math.max(payment.amountPaid - payment.amountDue, 0)
        : 0;
    if (payment.change !== expectedChange) {
      context.addIssue({
        code: 'custom',
        message:
          'Payment change must match the amount paid over the amount due.',
        path: ['change'],
      });
    }
    if (payment.status === 'SUCCESS' && !payment.paidAt) {
      context.addIssue({
        code: 'custom',
        message: 'Successful payments must include a payment timestamp.',
        path: ['paidAt'],
      });
    }
    if (payment.status === 'FAILED' && !payment.failureReason) {
      context.addIssue({
        code: 'custom',
        message: 'Failed payments must include a failure reason.',
        path: ['failureReason'],
      });
    }
  });

export type Payment = z.infer<typeof PaymentSchema>;
