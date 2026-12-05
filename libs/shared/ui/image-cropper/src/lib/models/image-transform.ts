import { z } from 'zod';

export const ImageTransformSchema = z
  .object({
    scale: z.number().positive().finite().optional(),
    rotate: z.number().finite().optional(),
    flipH: z.boolean().optional(),
    flipV: z.boolean().optional(),
    translateH: z.number().finite().optional(),
    translateV: z.number().finite().optional(),
  })
  .strict();

export type ImageTransform = Readonly<z.infer<typeof ImageTransformSchema>>;
