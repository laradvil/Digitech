import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

export const DEFAULT_IMAGE_TAG_COLOR = '#00F0FF';

export const ImageTagColorSchema = z
  .string()
  .regex(/^#[\da-f]{6}$/i, 'Tag color must be a six-digit hex color.');

export const ImageTagSchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema.optional(),
  name: z.string().trim().min(1).max(64),
  color: ImageTagColorSchema.default(DEFAULT_IMAGE_TAG_COLOR),
  createdAt: ISODateSchema,
});

export const ImageTagInputSchema = ImageTagSchema.pick({
  name: true,
  color: true,
});

export const ImageTagColorInputSchema = z.object({
  color: ImageTagColorSchema,
});

export type ImageTag = z.infer<typeof ImageTagSchema>;
export type ImageTagInput = z.input<typeof ImageTagInputSchema>;
export type ImageTagColorInput = z.infer<typeof ImageTagColorInputSchema>;
