import { z } from "zod";

export const OrderStatusSchema = z.enum(["PENDING", "PAID", "CANCELED"]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;
