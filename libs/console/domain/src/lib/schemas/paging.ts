import { z } from 'zod';

export const makePaginatedSchema = <S extends z.ZodType>(itemSchema: S) => {
  return z.object({
    items: z.array(itemSchema),
    pageIndex: z.number().int().min(0),
    pageSize: z.number().int().min(1),
    total: z.number().int().min(0),
  });
};

export type Paginated<T> = {
  items: T[];
  pageIndex: number;
  pageSize: number;
  total: number;
};
