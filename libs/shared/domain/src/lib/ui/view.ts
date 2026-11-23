import { z } from 'zod';

export const VisibilityFilterSchema = z.enum(['all', 'active', 'hidden']);
export type VisibilityFilter = z.infer<typeof VisibilityFilterSchema>;

export type ViewLayout = 'grid' | 'compact';
