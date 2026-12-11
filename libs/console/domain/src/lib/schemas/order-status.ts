import { z } from 'zod';

export const OrderStatusSchema = z
  .enum(['PENDING', 'PAID', 'CANCELED'])
  .default('PENDING');
export type OrderStatus = z.infer<typeof OrderStatusSchema>;
