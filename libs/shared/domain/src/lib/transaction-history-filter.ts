import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';

export const TransactionHistoryFilterSchema = z.object({
  status: z.enum(['SUCCEEDED', 'CANCELED']).optional(),
  cashierId: IdSchema.optional(),
  dateFrom: ISODateSchema.optional(),
  dateTo: ISODateSchema.optional(),
  page: z.int().positive().optional(),
  pageSize: z.int().positive().optional(),
});

export type TransactionHistoryFilter = z.infer<
  typeof TransactionHistoryFilterSchema
>;
