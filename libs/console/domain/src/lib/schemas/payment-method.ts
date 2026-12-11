import { z } from 'zod';

export const PaymentMethodSchema = z.enum(['CASH', 'CARD', 'QRIS', 'E_WALLET']);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;
