import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { MoneySchema } from './money';
import { OrderItemSchema } from './order-item';
import { OrderStatusSchema } from './order-status';
import { DEFAULT_TAX_RATE_PERCENT } from './order-totals';
import { makePaginatedSchema } from './paging';
import { QuerySchema } from './query';
import { WorkspaceIdSchema } from './workspace';

export const OrderSchema = z
  .object({
    id: IdSchema,
    workspaceId: WorkspaceIdSchema,
    customerName: z.string().optional(),
    cashierId: IdSchema,
    cashierName: z.string().optional(),
    items: z.array(OrderItemSchema).min(1),
    subtotal: MoneySchema,
    discount: MoneySchema,
    tax: MoneySchema,
    taxRatePercent: z.number().nonnegative().default(DEFAULT_TAX_RATE_PERCENT),
    total: MoneySchema,
    status: OrderStatusSchema,
    createdAt: ISODateSchema,
    updatedAt: ISODateSchema,
    cancelReason: z.string().optional(),
  })
  .superRefine((order, context) => {
    const lineTotal = order.items.reduce((sum, item) => sum + item.subtotal, 0);
    if (lineTotal !== order.subtotal) {
      context.addIssue({
        code: 'custom',
        message: 'Order subtotal must equal the sum of its line subtotals.',
        path: ['subtotal'],
      });
    }
    if (order.discount > order.subtotal) {
      context.addIssue({
        code: 'custom',
        message: 'Order discount cannot exceed its subtotal.',
        path: ['discount'],
      });
    }
    if (order.discount <= order.subtotal) {
      const expectedTax = Math.round(
        ((order.subtotal - order.discount) *
          Math.max(order.taxRatePercent, 0)) /
          100,
      );
      if (order.tax !== expectedTax) {
        context.addIssue({
          code: 'custom',
          message:
            'Order tax must equal the taxable amount at the saved tax rate.',
          path: ['tax'],
        });
      }
    }
    if (order.total !== order.subtotal - order.discount + order.tax) {
      context.addIssue({
        code: 'custom',
        message: 'Order total must equal subtotal minus discount plus tax.',
        path: ['total'],
      });
    }
    if (order.status === 'CANCELED' && !order.cancelReason?.trim()) {
      context.addIssue({
        code: 'custom',
        message: 'Canceled orders must include a cancellation reason.',
        path: ['cancelReason'],
      });
    }
  });

export type Order = z.infer<typeof OrderSchema>;

export const OrderSortSchema = z
  .enum(['time-desc', 'time-asc', 'createdAt'])
  .default('time-desc');

export type OrderSort = z.infer<typeof OrderSortSchema>;

export const OrderQuerySchema = QuerySchema.extend({
  cashierId: z.string().trim().default(''),
  status: z.enum(['PENDING', 'PAID', 'CANCELED']).optional(),
  dateFrom: ISODateSchema.optional(),
  dateTo: ISODateSchema.optional(),
  sort: OrderSortSchema,
});

export type OrderQuery = z.infer<typeof OrderQuerySchema>;

export const OrderStatsSchema = z.object({
  active: z.int().nonnegative(),
  completed: z.int().nonnegative(),
  canceled: z.int().nonnegative(),
  totalVolume: z.number().nonnegative(),
});

export type OrderStats = z.infer<typeof OrderStatsSchema>;

export const PaginatedOrderSchema = makePaginatedSchema(OrderSchema);

export type PaginatedOrder = z.infer<typeof PaginatedOrderSchema>;

export const CreateOrderSchema = z.object({
  cashierId: IdSchema.optional(),
  customerName: z.string().max(120).optional(),
  items: z.array(OrderItemSchema).min(1),
  discount: MoneySchema.optional(),
  taxRatePercent: z.number().nonnegative().optional(),
});

export type CreateOrder = z.infer<typeof CreateOrderSchema>;

export const UpdateOrdersStatusSchema = z.object({
  orderIds: z.array(IdSchema).min(1),
  status: z.literal('CANCELED'),
  cancelReason: z.string().optional(),
});

export type UpdateOrdersStatus = z.infer<typeof UpdateOrdersStatusSchema>;
