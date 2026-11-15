import { z } from "zod";

import { ISODateSchema } from "./date";
import { IdSchema } from "./id";
import { MoneySchema } from "./money";
import { OrderItemSchema } from "./order-item";
import { OrderStatusSchema } from "./order-status";

export const OrderSchema = z
  .object({
    id: IdSchema,
    customerName: z.string().optional(),
    cashierId: IdSchema,
    items: z.array(OrderItemSchema).min(1),
    subtotal: MoneySchema,
    discount: MoneySchema,
    tax: MoneySchema,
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
        code: "custom",
        message: "Order subtotal must equal the sum of its line subtotals.",
        path: ["subtotal"],
      });
    }
    if (order.discount > order.subtotal) {
      context.addIssue({
        code: "custom",
        message: "Order discount cannot exceed its subtotal.",
        path: ["discount"],
      });
    }
    if (order.total !== order.subtotal - order.discount + order.tax) {
      context.addIssue({
        code: "custom",
        message: "Order total must equal subtotal minus discount plus tax.",
        path: ["total"],
      });
    }
    if (order.status === "CANCELED" && !order.cancelReason?.trim()) {
      context.addIssue({
        code: "custom",
        message: "Canceled orders must include a cancellation reason.",
        path: ["cancelReason"],
      });
    }
  });

export type Order = z.infer<typeof OrderSchema>;
