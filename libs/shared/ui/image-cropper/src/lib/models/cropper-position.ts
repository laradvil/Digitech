import { z } from 'zod';

/** A rectangle in display space or natural image space, depending on context. */
export interface CropperPosition {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export const CropperPositionSchema = z
  .object({
    x1: z.number().finite(),
    y1: z.number().finite(),
    x2: z.number().finite(),
    y2: z.number().finite(),
  })
  .strict();

export const DimensionsSchema = z
  .object({
    width: z.number().positive().finite(),
    height: z.number().positive().finite(),
  })
  .strict();

export const ResizeDirectionSchema = z.enum([
  'top',
  'bottom',
  'left',
  'right',
  'topleft',
  'topright',
  'bottomleft',
  'bottomright',
  'move',
  'move-image',
]);

export type ResizeDirection = z.infer<typeof ResizeDirectionSchema>;
