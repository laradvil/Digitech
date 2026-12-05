import { z } from 'zod';

export const OutputFormatSchema = z.enum([
  'png',
  'jpeg',
  'webp',
  'bmp',
  'ico',
]);
export const OutputTypeSchema = z.enum(['blob', 'base64']);
export const ImageAlignmentSchema = z.enum(['left', 'center']);

/** Runtime-validated configuration accepted by the cropper. */
export const CropperOptionsSchema = z
  .object({
    format: OutputFormatSchema,
    output: OutputTypeSchema,
    aspectRatio: z.number().positive().finite(),
    maintainAspectRatio: z.boolean(),
    containWithinAspectRatio: z.boolean(),
    resizeToWidth: z.number().int().nonnegative().finite(),
    resizeToHeight: z.number().int().nonnegative().finite(),
    cropperStaticWidth: z.number().int().nonnegative().finite(),
    cropperStaticHeight: z.number().int().nonnegative().finite(),
    cropperMinWidth: z.number().nonnegative().finite(),
    cropperMinHeight: z.number().nonnegative().finite(),
    cropperMaxWidth: z.number().nonnegative().finite(),
    cropperMaxHeight: z.number().nonnegative().finite(),
    initialStepSize: z.number().positive().finite(),
    onlyScaleDown: z.boolean(),
    roundCropper: z.boolean(),
    imageQuality: z.number().min(0).max(100).finite(),
    autoCrop: z.boolean(),
    alignImage: ImageAlignmentSchema,
    backgroundColor: z.string().optional(),
    hideResizeSquares: z.boolean(),
    disabled: z.boolean(),
    canvasRotation: z.number().finite(),
    allowMoveImage: z.boolean(),
    maxSourceBytes: z.number().int().positive().finite(),
    shutterSound: z.boolean(),
    imageAltText: z.string(),
    cropperFrameAriaLabel: z.string().min(1),
  })
  .strict();

export const CropperOptionsPatchSchema = CropperOptionsSchema.partial().strict();
export const ImageNormalizationOptionsSchema = CropperOptionsSchema.pick({
  aspectRatio: true,
  containWithinAspectRatio: true,
  canvasRotation: true,
  backgroundColor: true,
  maxSourceBytes: true,
}).strict();

export type OutputFormat = z.infer<typeof OutputFormatSchema>;
export type OutputType = z.infer<typeof OutputTypeSchema>;
export type ImageAlignment = z.infer<typeof ImageAlignmentSchema>;
export type CropperOptions = Readonly<z.infer<typeof CropperOptionsSchema>>;
export type CropperOptionsPatch = Readonly<
  z.infer<typeof CropperOptionsPatchSchema>
>;
export type ImageNormalizationOptions = Readonly<
  z.infer<typeof ImageNormalizationOptionsSchema>
>;

export const DEFAULT_CROPPER_OPTIONS = {
  format: 'png',
  output: 'blob',
  aspectRatio: 1,
  maintainAspectRatio: true,
  containWithinAspectRatio: false,
  resizeToWidth: 0,
  resizeToHeight: 0,
  cropperStaticWidth: 0,
  cropperStaticHeight: 0,
  cropperMinWidth: 0,
  cropperMinHeight: 0,
  cropperMaxWidth: 0,
  cropperMaxHeight: 0,
  initialStepSize: 3,
  onlyScaleDown: false,
  roundCropper: false,
  imageQuality: 92,
  autoCrop: true,
  alignImage: 'center',
  hideResizeSquares: false,
  disabled: false,
  canvasRotation: 0,
  allowMoveImage: false,
  maxSourceBytes: 3 * 1024 * 1024,
  shutterSound: true,
  imageAltText: '',
  cropperFrameAriaLabel: 'Crop photo',
} as const satisfies CropperOptions;
