import { z } from 'zod';

export const makePaginatedSchema = <S extends z.ZodType>(item: S) => {
  return z.object({
    items: z.array(item),
    total: z.number().int().min(0),
    pageIndex: z.number().int().min(0),
    pageSize: z.number().int().min(1),
  });
};

// TODO: can I infer this from `pageSchema` instead?
// NOTE: This is useless for now...
export interface Page<T> {
  items: T[];
  total: number;
  pageIndex: number;
  pageSize: number;
}
