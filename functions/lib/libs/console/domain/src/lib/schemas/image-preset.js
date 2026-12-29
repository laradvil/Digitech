"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaginatedImagePresetsSchema = exports.ImagePresetTagsInputSchema = exports.ImagePresetInputSchema = exports.ImagePresetSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const paging_1 = require("./paging");
const workspace_1 = require("./workspace");
const ImageTagIdsSchema = zod_1.z
    .array(id_1.IdSchema)
    .refine((tagIds) => new Set(tagIds).size === tagIds.length, {
    message: 'Image tags must be unique.',
});
exports.ImagePresetSchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    label: zod_1.z.string().optional(),
    imagePath: zod_1.z.string().trim().min(1).optional(),
    tagIds: ImageTagIdsSchema.optional(),
    url: zod_1.z.string().optional(),
    createdAt: date_1.ISODateSchema,
});
exports.ImagePresetInputSchema = exports.ImagePresetSchema.pick({
    label: true,
    imagePath: true,
    tagIds: true,
    url: true,
});
exports.ImagePresetTagsInputSchema = zod_1.z.object({
    tagIds: ImageTagIdsSchema,
});
exports.PaginatedImagePresetsSchema = (0, paging_1.makePaginatedSchema)(exports.ImagePresetSchema);
//# sourceMappingURL=image-preset.js.map