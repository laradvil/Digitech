import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { makePaginatedSchema } from './paging';
import { WorkspaceIdSchema } from './workspace';

const ImageTagIdsSchema = z
  .array(IdSchema)
  .refine((tagIds) => new Set(tagIds).size === tagIds.length, {
    message: 'Image tags must be unique.',
  });

export const ImagePresetSchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema.optional(),
  label: z.string().optional(),
  imagePath: z.string().trim().min(1).optional(),
  tagIds: ImageTagIdsSchema.optional(),
  url: z.string().optional(),
  createdAt: ISODateSchema,
});

export const ImagePresetInputSchema = ImagePresetSchema.pick({
  label: true,
  imagePath: true,
  tagIds: true,
  url: true,
});

export const ImagePresetTagsInputSchema = z.object({
  tagIds: ImageTagIdsSchema,
});

export type ImagePreset = z.infer<typeof ImagePresetSchema>;
export type ImagePresetInput = z.infer<typeof ImagePresetInputSchema>;
export type ImagePresetTagsInput = z.infer<typeof ImagePresetTagsInputSchema>;

export const PaginatedImagePresetsSchema =
  makePaginatedSchema(ImagePresetSchema);

export type PaginatedImagePresets = z.infer<typeof PaginatedImagePresetsSchema>;
