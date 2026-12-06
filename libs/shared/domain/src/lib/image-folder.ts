import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';

export const ImageFolderSchema = z.object({
  id: IdSchema,
  name: z.string().trim().min(1).max(64),
  createdAt: ISODateSchema,
});

export const ImageFolderInputSchema = ImageFolderSchema.pick({
  name: true,
});

export type ImageFolder = z.infer<typeof ImageFolderSchema>;
export type ImageFolderInput = z.infer<typeof ImageFolderInputSchema>;
