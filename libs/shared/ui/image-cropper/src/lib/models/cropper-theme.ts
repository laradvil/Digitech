import { z } from 'zod';

export const CropperThemeSchema = z.enum(['light', 'dark', 'system']);
export type CropperTheme = z.infer<typeof CropperThemeSchema>;
