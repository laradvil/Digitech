"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImageAssetSchema = exports.ImageUploadProgressSchema = exports.ImageUploadInputSchema = exports.DEFAULT_IMAGE_EDITOR_CONFIG = exports.ImageEditorConfigSchema = exports.ImageEditorOutputSchema = exports.ImageEditorResizePresetSchema = exports.ImageEditorAspectPresetSchema = exports.ImageEditorFormatSchema = exports.MAX_SOURCE_IMAGE_BYTES = exports.IMAGE_OUTPUT_MAX_DIMENSION = exports.MAX_IMAGE_UPLOAD_BYTES = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
exports.MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024;
exports.IMAGE_OUTPUT_MAX_DIMENSION = 1024;
exports.MAX_SOURCE_IMAGE_BYTES = 5 * 1024 * 1024;
exports.ImageEditorFormatSchema = zod_1.z.enum([
    'image/jpeg',
    'image/png',
    'image/webp',
]);
exports.ImageEditorAspectPresetSchema = zod_1.z.object({
    id: zod_1.z.string().trim().min(1).max(64),
    label: zod_1.z.string().trim().min(1).max(100),
    width: zod_1.z.int().positive(),
    height: zod_1.z.int().positive(),
});
exports.ImageEditorResizePresetSchema = zod_1.z.object({
    id: zod_1.z.string().trim().min(1).max(64),
    label: zod_1.z.string().trim().min(1).max(100),
    width: zod_1.z.int().positive().max(4096),
    height: zod_1.z.int().positive().max(4096),
});
exports.ImageEditorOutputSchema = zod_1.z.object({
    maxDimension: zod_1.z.int().positive().max(exports.IMAGE_OUTPUT_MAX_DIMENSION),
    format: exports.ImageEditorFormatSchema,
    quality: zod_1.z.number().min(0).max(1),
});
exports.ImageEditorConfigSchema = zod_1.z
    .object({
    acceptedFormats: zod_1.z.array(exports.ImageEditorFormatSchema).min(1),
    maxSourceBytes: zod_1.z.int().positive(),
    maxUploadBytes: zod_1.z.int().positive(),
    aspectPresets: zod_1.z.array(exports.ImageEditorAspectPresetSchema).min(1),
    resizePresets: zod_1.z.array(exports.ImageEditorResizePresetSchema).default([]),
    output: exports.ImageEditorOutputSchema,
})
    .superRefine((config, context) => {
    for (const preset of config.resizePresets) {
        if (preset.width > config.output.maxDimension ||
            preset.height > config.output.maxDimension) {
            context.addIssue({
                code: 'custom',
                message: 'Resize dimensions must not exceed output maxDimension.',
                path: ['resizePresets', preset.id],
            });
        }
    }
});
exports.DEFAULT_IMAGE_EDITOR_CONFIG = {
    acceptedFormats: ['image/jpeg', 'image/png', 'image/webp'],
    maxSourceBytes: exports.MAX_SOURCE_IMAGE_BYTES,
    maxUploadBytes: exports.MAX_IMAGE_UPLOAD_BYTES,
    aspectPresets: [
        { id: 'square', label: 'Square', width: 1, height: 1 },
        { id: 'landscape', label: 'Landscape 4:3', width: 4, height: 3 },
        { id: 'portrait', label: 'Portrait 3:4', width: 3, height: 4 },
    ],
    resizePresets: [],
    output: {
        maxDimension: exports.IMAGE_OUTPUT_MAX_DIMENSION,
        format: 'image/webp',
        quality: 0.86,
    },
};
exports.ImageUploadInputSchema = zod_1.z
    .object({
    fileName: zod_1.z.string().trim().min(1).max(255),
    contentType: zod_1.z.enum(['image/jpeg', 'image/png', 'image/webp']),
    dataUrl: zod_1.z
        .string()
        .min(1)
        .max(12 * 1024 * 1024),
    sizeBytes: zod_1.z.int().positive().max(exports.MAX_IMAGE_UPLOAD_BYTES),
    width: zod_1.z.int().positive().max(exports.IMAGE_OUTPUT_MAX_DIMENSION),
    height: zod_1.z.int().positive().max(exports.IMAGE_OUTPUT_MAX_DIMENSION),
})
    .refine((input) => input.dataUrl.startsWith(`data:${input.contentType};`), {
    message: 'Image data does not match its content type.',
    path: ['dataUrl'],
})
    .refine((input) => {
    const match = /^data:[^;,]+;base64,([A-Za-z0-9+/]+={0,2})$/.exec(input.dataUrl);
    if (!match || match[1].length % 4 !== 0)
        return false;
    const padding = match[1].endsWith('==')
        ? 2
        : match[1].endsWith('=')
            ? 1
            : 0;
    const decodedBytes = (match[1].length / 4) * 3 - padding;
    return decodedBytes === input.sizeBytes;
}, {
    message: 'Image data size does not match its metadata.',
    path: ['sizeBytes'],
});
exports.ImageUploadProgressSchema = zod_1.z.object({
    stage: zod_1.z.enum(['processing', 'uploading', 'complete']),
    progress: zod_1.z.int().min(0).max(100),
});
exports.ImageAssetSchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    imagePath: zod_1.z.string().trim().min(1),
    fileName: zod_1.z.string().trim().min(1).max(255),
    contentType: zod_1.z.enum(['image/jpeg', 'image/png', 'image/webp']),
    sizeBytes: zod_1.z.int().positive().max(exports.MAX_IMAGE_UPLOAD_BYTES),
    width: zod_1.z.int().positive().max(exports.IMAGE_OUTPUT_MAX_DIMENSION),
    height: zod_1.z.int().positive().max(exports.IMAGE_OUTPUT_MAX_DIMENSION),
    previewUrl: zod_1.z.string().min(1),
    createdAt: date_1.ISODateSchema,
});
//# sourceMappingURL=image-asset.js.map