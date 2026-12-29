"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AssignUserRoleInputSchema = exports.UpdateRoleGrantsInputSchema = exports.UpdateCustomRoleInputSchema = exports.CreateCustomRoleInputSchema = exports.UserRoleAssignmentSchema = exports.AccessGrantSchema = exports.AccessRoleSchema = exports.BUILT_IN_ROLE_PERMISSIONS = exports.BUILT_IN_GLOBAL_ADMIN_ROLE_ID = exports.LANDING_ROUTE_CAPABILITY_ORDER = exports.ACCESS_PERMISSION_SPECS = exports.AccessActionSchema = exports.ACCESS_ACTIONS = exports.AccessResourceSchema = exports.ACCESS_RESOURCES = exports.AccessPermissionSchema = exports.ACCESS_PERMISSIONS = void 0;
exports.builtInRoleId = builtInRoleId;
const zod_1 = require("zod");
const routes_constants_1 = require("../constants/routes.constants");
const date_1 = require("./date");
const id_1 = require("./id");
const user_role_1 = require("./user-role");
const workspace_1 = require("./workspace");
exports.ACCESS_PERMISSIONS = [
    'orders:read',
    'orders:write',
    'orders:filter-any-date',
    'reports:read',
    'catalog:manage',
    'images:read',
    'images:manage',
    'settings:access',
    'users:manage',
    'access:manage',
    'translations:manage',
    'widgets:active-orders:read',
    'widgets:shift-summary:read',
];
exports.AccessPermissionSchema = zod_1.z.enum(exports.ACCESS_PERMISSIONS);
exports.ACCESS_RESOURCES = [
    'orders',
    'reports',
    'catalog',
    'images',
    'settings',
    'users',
    'access',
    'translations',
    'widgets:active-orders',
    'widgets:shift-summary',
];
exports.AccessResourceSchema = zod_1.z.enum(exports.ACCESS_RESOURCES);
exports.ACCESS_ACTIONS = [
    'read',
    'write',
    'filter-any-date',
    'manage',
    'access',
];
exports.AccessActionSchema = zod_1.z.enum(exports.ACCESS_ACTIONS);
exports.ACCESS_PERMISSION_SPECS = {
    'orders:read': { resource: 'orders', action: 'read' },
    'orders:write': { resource: 'orders', action: 'write' },
    'orders:filter-any-date': { resource: 'orders', action: 'filter-any-date' },
    'reports:read': { resource: 'reports', action: 'read' },
    'catalog:manage': { resource: 'catalog', action: 'manage' },
    'images:read': { resource: 'images', action: 'read' },
    'images:manage': { resource: 'images', action: 'manage' },
    'settings:access': { resource: 'settings', action: 'access' },
    'users:manage': { resource: 'users', action: 'manage' },
    'access:manage': { resource: 'access', action: 'manage' },
    'translations:manage': { resource: 'translations', action: 'manage' },
    'widgets:active-orders:read': {
        resource: 'widgets:active-orders',
        action: 'read',
    },
    'widgets:shift-summary:read': {
        resource: 'widgets:shift-summary',
        action: 'read',
    },
};
/** Capability-driven post-login landing route order (highest priority first). */
exports.LANDING_ROUTE_CAPABILITY_ORDER = [
    { permission: 'orders:read', route: `${routes_constants_1.CONSOLE_BASE_URL}/orders` },
    { permission: 'catalog:manage', route: `${routes_constants_1.CONSOLE_BASE_URL}/products` },
    { permission: 'images:manage', route: `${routes_constants_1.CONSOLE_BASE_URL}/image-gallery` },
    { permission: 'users:manage', route: `${routes_constants_1.CONSOLE_BASE_URL}/users` },
    { permission: 'settings:access', route: `${routes_constants_1.CONSOLE_BASE_URL}/settings` },
];
exports.BUILT_IN_GLOBAL_ADMIN_ROLE_ID = 'role-admin';
/** Deterministic built-in role ID; ADMIN is global, workspace presets include workspaceId. */
function builtInRoleId(role, workspaceId) {
    if (role === 'ADMIN')
        return exports.BUILT_IN_GLOBAL_ADMIN_ROLE_ID;
    const scope = workspaceId ?? 'ws-default';
    return `${scope}:role-${role.toLowerCase()}`;
}
exports.BUILT_IN_ROLE_PERMISSIONS = {
    CASHIER: [
        'orders:read',
        'orders:write',
        'reports:read',
        'images:read',
        'settings:access',
        'widgets:active-orders:read',
        'widgets:shift-summary:read',
    ],
    OWNER: [
        'orders:read',
        'orders:filter-any-date',
        'reports:read',
        'catalog:manage',
        'images:read',
        'images:manage',
        'settings:access',
        'users:manage',
        'access:manage',
        'widgets:active-orders:read',
        'widgets:shift-summary:read',
    ],
    ADMIN: [
        'orders:read',
        'orders:filter-any-date',
        'reports:read',
        'catalog:manage',
        'images:read',
        'images:manage',
        'settings:access',
        'users:manage',
        'access:manage',
        'translations:manage',
        'widgets:active-orders:read',
        'widgets:shift-summary:read',
    ],
};
exports.AccessRoleSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    name: zod_1.z.string().trim().min(2).max(48),
    description: zod_1.z.string().trim().max(240).nullable().default(null),
    builtInRole: user_role_1.UserRoleSchema.nullable().default(null),
    isLocked: zod_1.z.boolean(),
    archivedAt: date_1.ISODateSchema.nullable().default(null),
    createdAt: date_1.ISODateSchema,
    updatedAt: date_1.ISODateSchema,
})
    .superRefine((role, context) => {
    if (role.builtInRole !== null && !role.isLocked) {
        context.addIssue({
            code: 'custom',
            message: 'Built-in roles (ADMIN, OWNER, CASHIER) must remain locked.',
            path: ['isLocked'],
        });
    }
    if (role.builtInRole === 'ADMIN' && role.workspaceId !== null) {
        context.addIssue({
            code: 'custom',
            message: 'Built-in global ADMIN role must have a null workspaceId.',
            path: ['workspaceId'],
        });
    }
    if (role.builtInRole !== 'ADMIN' && role.workspaceId === null) {
        context.addIssue({
            code: 'custom',
            message: 'Workspace roles must specify a non-null workspaceId.',
            path: ['workspaceId'],
        });
    }
});
exports.AccessGrantSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    roleId: id_1.IdSchema,
    permission: exports.AccessPermissionSchema,
    resource: exports.AccessResourceSchema,
    action: exports.AccessActionSchema,
    effect: zod_1.z.literal('ALLOW'),
    createdAt: date_1.ISODateSchema,
})
    .superRefine((grant, context) => {
    const spec = exports.ACCESS_PERMISSION_SPECS[grant.permission];
    if (grant.resource !== spec.resource || grant.action !== spec.action) {
        context.addIssue({
            code: 'custom',
            message: 'Grant resource and action must match the closed permission catalog.',
            path: ['permission'],
        });
    }
});
/** Single-role-per-user assignment scoped to a workspace (or global ADMIN). */
exports.UserRoleAssignmentSchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    userId: id_1.IdSchema,
    roleId: id_1.IdSchema,
    assignedByUserId: id_1.IdSchema,
    assignedAt: date_1.ISODateSchema,
    updatedAt: date_1.ISODateSchema,
});
exports.CreateCustomRoleInputSchema = zod_1.z.object({
    workspaceId: workspace_1.WorkspaceIdSchema,
    name: zod_1.z.string().trim().min(2).max(48),
    description: zod_1.z.string().trim().max(240).nullable().default(null),
    permissions: zod_1.z.array(exports.AccessPermissionSchema).default([]),
});
exports.UpdateCustomRoleInputSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(2).max(48).optional(),
    description: zod_1.z.string().trim().max(240).nullable().optional(),
})
    .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: 'At least one custom role field must be provided.',
});
exports.UpdateRoleGrantsInputSchema = zod_1.z.object({
    permissions: zod_1.z.array(exports.AccessPermissionSchema),
});
exports.AssignUserRoleInputSchema = zod_1.z.object({
    userId: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    roleId: id_1.IdSchema,
});
//# sourceMappingURL=access-control.js.map