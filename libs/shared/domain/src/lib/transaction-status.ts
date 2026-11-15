import { z } from "zod";

export const TransactionStatusSchema = z.enum(["SUCCEEDED", "CANCELED"]);
export type TransactionStatus = z.infer<typeof TransactionStatusSchema>;
