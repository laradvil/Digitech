"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImageTagColorInputSchema = exports.ImageTagInputSchema = exports.ImageTagSchema = exports.ImageTagColorSchema = exports.DEFAULT_IMAGE_TAG_COLOR = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
exports.DEFAULT_IMAGE_TAG_COLOR = '#00F0FF';
exports.ImageTagColorSchema = zod_1.z
    .string()
    .regex(/^#[\da-f]{6}$/i, 'Tag color must be a six-digit hex color.');
exports.ImageTagSchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    name: zod_1.z.string().trim().min(1).max(64),
    color: exports.ImageTagColorSchema.default(exports.DEFAULT_IMAGE_TAG_COLOR),
    createdAt: date_1.ISODateSchema,
});
exports.ImageTagInputSchema = exports.ImageTagSchema.pick({
    name: true,
    color: true,
});
exports.ImageTagColorInputSchema = zod_1.z.object({
    color: exports.ImageTagColorSchema,
});
//# sourceMappingURL=image-tag.js.map