import { z } from "zod";

export const MoneySchema = z.int().nonnegative();
export type Money = z.infer<typeof MoneySchema>;
