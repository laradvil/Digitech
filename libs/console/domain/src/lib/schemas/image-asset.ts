import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

export const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024;
export const IMAGE_OUTPUT_MAX_DIMENSION = 1024;
export const MAX_SOURCE_IMAGE_BYTES = 5 * 1024 * 1024;

export const ImageEditorFormatSchema = z.enum([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ImageEditorAspectPresetSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1).max(100),
  width: z.int().positive(),
  height: z.int().positive(),
});

export const ImageEditorResizePresetSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1).max(100),
  width: z.int().positive().max(4096),
  height: z.int().positive().max(4096),
});

export const ImageEditorOutputSchema = z.object({
  maxDimension: z.int().positive().max(IMAGE_OUTPUT_MAX_DIMENSION),
  format: ImageEditorFormatSchema,
  quality: z.number().min(0).max(1),
});

export const ImageEditorConfigSchema = z
  .object({
    acceptedFormats: z.array(ImageEditorFormatSchema).min(1),
    maxSourceBytes: z.int().positive(),
    maxUploadBytes: z.int().positive(),
    aspectPresets: z.array(ImageEditorAspectPresetSchema).min(1),
    resizePresets: z.array(ImageEditorResizePresetSchema).default([]),
    output: ImageEditorOutputSchema,
  })
  .superRefine((config, context) => {
    for (const preset of config.resizePresets) {
      if (
        preset.width > config.output.maxDimension ||
        preset.height > config.output.maxDimension
      ) {
        context.addIssue({
          code: 'custom',
          message: 'Resize dimensions must not exceed output maxDimension.',
          path: ['resizePresets', preset.id],
        });
      }
    }
  });

export type ImageEditorFormat = z.infer<typeof ImageEditorFormatSchema>;
export type ImageEditorAspectPreset = z.infer<
  typeof ImageEditorAspectPresetSchema
>;
export type ImageEditorResizePreset = z.infer<
  typeof ImageEditorResizePresetSchema
>;
export type ImageEditorOutput = z.infer<typeof ImageEditorOutputSchema>;
export type ImageEditorConfig = z.infer<typeof ImageEditorConfigSchema>;

export const DEFAULT_IMAGE_EDITOR_CONFIG: ImageEditorConfig = {
  acceptedFormats: ['image/jpeg', 'image/png', 'image/webp'],
  maxSourceBytes: MAX_SOURCE_IMAGE_BYTES,
  maxUploadBytes: MAX_IMAGE_UPLOAD_BYTES,
  aspectPresets: [
    { id: 'square', label: 'Square', width: 1, height: 1 },
    { id: 'landscape', label: 'Landscape 4:3', width: 4, height: 3 },
    { id: 'portrait', label: 'Portrait 3:4', width: 3, height: 4 },
  ],
  resizePresets: [],
  output: {
    maxDimension: IMAGE_OUTPUT_MAX_DIMENSION,
    format: 'image/webp',
    quality: 0.86,
  },
};

export const ImageUploadInputSchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    dataUrl: z
      .string()
      .min(1)
      .max(12 * 1024 * 1024),
    sizeBytes: z.int().positive().max(MAX_IMAGE_UPLOAD_BYTES),
    width: z.int().positive().max(IMAGE_OUTPUT_MAX_DIMENSION),
    height: z.int().positive().max(IMAGE_OUTPUT_MAX_DIMENSION),
  })
  .refine((input) => input.dataUrl.startsWith(`data:${input.contentType};`), {
    message: 'Image data does not match its content type.',
    path: ['dataUrl'],
  })
  .refine(
    (input) => {
      const match = /^data:[^;,]+;base64,([A-Za-z0-9+/]+={0,2})$/.exec(
        input.dataUrl,
      );
      if (!match || match[1].length % 4 !== 0) return false;
      const padding = match[1].endsWith('==')
        ? 2
        : match[1].endsWith('=')
          ? 1
          : 0;
      const decodedBytes = (match[1].length / 4) * 3 - padding;
      return decodedBytes === input.sizeBytes;
    },
    {
      message: 'Image data size does not match its metadata.',
      path: ['sizeBytes'],
    },
  );

export type ImageUploadInput = z.infer<typeof ImageUploadInputSchema>;

export const ImageUploadProgressSchema = z.object({
  stage: z.enum(['processing', 'uploading', 'complete']),
  progress: z.int().min(0).max(100),
});

export type ImageUploadProgress = z.infer<typeof ImageUploadProgressSchema>;

export interface ImageUploadOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ImageUploadProgress) => void;
}

export const ImageAssetSchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema,
  imagePath: z.string().trim().min(1),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  sizeBytes: z.int().positive().max(MAX_IMAGE_UPLOAD_BYTES),
  width: z.int().positive().max(IMAGE_OUTPUT_MAX_DIMENSION),
  height: z.int().positive().max(IMAGE_OUTPUT_MAX_DIMENSION),
  previewUrl: z.string().min(1),
  createdAt: ISODateSchema,
});

export type ImageAsset = z.infer<typeof ImageAssetSchema>;
