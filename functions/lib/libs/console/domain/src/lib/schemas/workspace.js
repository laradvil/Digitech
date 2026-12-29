"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkspaceSchema = exports.WorkspaceStatusSchema = exports.WorkspaceIdSchema = exports.DEFAULT_WORKSPACE_ID = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
/** Seeded default workspace ID for Phase 10 single-workspace / mock operation. */
exports.DEFAULT_WORKSPACE_ID = 'ws-default';
exports.WorkspaceIdSchema = id_1.IdSchema;
exports.WorkspaceStatusSchema = zod_1.z.enum(['SETUP_PENDING', 'READY']);
exports.WorkspaceSchema = zod_1.z.object({
    id: exports.WorkspaceIdSchema,
    name: zod_1.z.string().trim().min(2).max(64),
    slug: zod_1.z.string().trim().lowercase().min(2).max(64),
    status: exports.WorkspaceStatusSchema.default('READY'),
    createdAt: date_1.ISODateSchema,
    updatedAt: date_1.ISODateSchema,
});
//# sourceMappingURL=workspace.js.map