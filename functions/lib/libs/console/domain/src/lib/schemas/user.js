"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserListQuerySchema = exports.UpdateUserInputSchema = exports.CreateUserInputSchema = exports.UserSchema = exports.UserStatusSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const user_role_1 = require("./user-role");
const workspace_1 = require("./workspace");
exports.UserStatusSchema = zod_1.z.enum([
    'PENDING_ACTIVATION',
    'ACTIVE',
    'SUSPENDED',
]);
exports.UserSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    handle: zod_1.z.string().trim().lowercase().min(2).max(32),
    displayName: zod_1.z.string().trim().min(2).max(32),
    email: zod_1.z.email().min(12),
    role: user_role_1.UserRoleSchema,
    status: exports.UserStatusSchema.default('ACTIVE'),
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    avatarUrl: zod_1.z.url().nullable().default(null),
    bio: zod_1.z.string().max(500).nullable().default(null),
    createdAt: date_1.ISODateSchema,
})
    .superRefine((user, context) => {
    if (user.role === 'ADMIN' && user.workspaceId !== null) {
        context.addIssue({
            code: 'custom',
            message: 'Global ADMIN accounts must not belong to a single workspace.',
            path: ['workspaceId'],
        });
    }
    if (user.role !== 'ADMIN' && user.workspaceId === null) {
        context.addIssue({
            code: 'custom',
            message: 'Non-ADMIN accounts must be owned by a single workspace.',
            path: ['workspaceId'],
        });
    }
});
/** Admin/Owner input to provision a user as PENDING_ACTIVATION (never includes a PIN). */
exports.CreateUserInputSchema = zod_1.z.object({
    handle: zod_1.z.string().trim().lowercase().min(2).max(32),
    displayName: zod_1.z.string().trim().min(2).max(32),
    email: zod_1.z.email().min(12),
    roleId: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    avatarUrl: zod_1.z.url().nullable().default(null),
    bio: zod_1.z.string().max(500).nullable().default(null),
});
/** Editable user profile fields; role, status, and workspaceId use dedicated contracts. */
exports.UpdateUserInputSchema = zod_1.z
    .object({
    displayName: zod_1.z.string().trim().min(2).max(32).optional(),
    email: zod_1.z.email().min(12).optional(),
    avatarUrl: zod_1.z.url().nullable().optional(),
    bio: zod_1.z.string().max(500).nullable().optional(),
})
    .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: 'At least one editable user field must be provided.',
});
exports.UserListQuerySchema = zod_1.z.object({
    workspaceId: workspace_1.WorkspaceIdSchema.nullable().optional(),
    status: exports.UserStatusSchema.optional(),
    search: zod_1.z.string().trim().max(120).optional(),
});
//# sourceMappingURL=user.js.map