import { z } from 'zod';

export const IdSchema = z.string().trim().min(1);
export type Id = z.infer<typeof IdSchema>;
