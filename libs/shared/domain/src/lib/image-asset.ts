import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';

export const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024;
export const IMAGE_OUTPUT_MAX_DIMENSION = 1024;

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
