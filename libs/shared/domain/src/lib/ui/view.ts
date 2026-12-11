import { z } from 'zod';

/*
 * @deprecated this should be in product schema
 */
export const VisibilityFilterSchema = z.enum(['all', 'active', 'hidden']);
export type VisibilityFilter = z.infer<typeof VisibilityFilterSchema>;

export type ViewLayout = 'grid' | 'compact';
