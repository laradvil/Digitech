import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { makePaginatedSchema } from './paging';

export const ImagePresetSchema = z.object({
  id: IdSchema,
  label: z.string().optional(),
  imagePath: z.string().trim().min(1).optional(),
  url: z.string().optional(),
  createdAt: ISODateSchema,
});

export const ImagePresetInputSchema = ImagePresetSchema.pick({
  label: true,
  imagePath: true,
  url: true,
});

export type ImagePreset = z.infer<typeof ImagePresetSchema>;
export type ImagePresetInput = z.infer<typeof ImagePresetInputSchema>;

export const PaginatedImagePresetsSchema =
  makePaginatedSchema(ImagePresetSchema);

export type PaginatedImagePresets = z.infer<typeof PaginatedImagePresetsSchema>;
