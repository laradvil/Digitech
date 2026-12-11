import { z } from 'zod';

export const QuerySchema = z.object({
  search: z.string().trim().toLowerCase().default(''),
  pageIndex: z.int().nonnegative().default(0),
  pageSize: z.int().nonnegative().default(5),
  sort: z.string().default('createdAt'),
});

export type Query = z.infer<typeof QuerySchema>;
