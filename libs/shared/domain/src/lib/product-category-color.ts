import { z } from 'zod';

export const ColorPresetSchema = z.object({
  name: z.string().default('rose'),
  hex: z.hex().or(z.string()).default('#00000000'),
});

export type ColorPreset = z.infer<typeof ColorPresetSchema>;

export const PRODUCT_CATEGORY_COLOR_PRESETS = [
  { name: 'magenta', hex: '#FF0055' },
  { name: 'rose', hex: '#F43F5E' },
  { name: 'cyan', hex: '#00F0FF' },
  { name: 'cobalt', hex: '#3B82F6' },
  { name: 'lime', hex: '#A3E635' },
  { name: 'emerald', hex: '#10B981' },
  { name: 'violet', hex: '#A855F7' },
  { name: 'amber', hex: '#F59E0B' },
] as readonly ColorPreset[];

export type ProductCategoryColorPreset =
  (typeof PRODUCT_CATEGORY_COLOR_PRESETS)[number];
