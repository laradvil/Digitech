import { z } from "zod";

export const PageRequestSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

export type PageRequest = z.input<typeof PageRequestSchema>;

// TODO: can I infer this from schema instead?
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const pageSchema = <S extends z.ZodType>(item: S) => {
  return z.object({
    items: z.array(item),
    total: z.number().int().min(0),
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
  });
};

export function paginate<T>(all: T[], req: PageRequest = {}): Page<T> {
  const { page, pageSize } = PageRequestSchema.parse(req);
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    total: all.length,
    page,
    pageSize,
  };
}
