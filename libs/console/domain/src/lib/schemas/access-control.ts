import { z } from 'zod';

import { CONSOLE_BASE_URL } from '../constants/routes.constants';
import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { UserRole, UserRoleSchema } from './user-role';
import { WorkspaceId, WorkspaceIdSchema } from './workspace';

export const ACCESS_PERMISSIONS = [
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
] as const;

export const AccessPermissionSchema = z.enum(ACCESS_PERMISSIONS);
export type AccessPermission = z.infer<typeof AccessPermissionSchema>;

export const ACCESS_RESOURCES = [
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
] as const;

export const AccessResourceSchema = z.enum(ACCESS_RESOURCES);
export type AccessResource = z.infer<typeof AccessResourceSchema>;

export const ACCESS_ACTIONS = [
  'read',
  'write',
  'filter-any-date',
  'manage',
  'access',
] as const;

export const AccessActionSchema = z.enum(ACCESS_ACTIONS);
export type AccessAction = z.infer<typeof AccessActionSchema>;

export interface AccessPermissionSpec {
  readonly resource: AccessResource;
  readonly action: AccessAction;
}

export const ACCESS_PERMISSION_SPECS: Readonly<
  Record<AccessPermission, AccessPermissionSpec>
> = {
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
export const LANDING_ROUTE_CAPABILITY_ORDER: readonly {
  readonly permission: AccessPermission;
  readonly route: string;
}[] = [
  { permission: 'orders:read', route: `${CONSOLE_BASE_URL}/orders` },
  { permission: 'catalog:manage', route: `${CONSOLE_BASE_URL}/products` },
  { permission: 'images:manage', route: `${CONSOLE_BASE_URL}/image-gallery` },
  { permission: 'users:manage', route: `${CONSOLE_BASE_URL}/users` },
  { permission: 'settings:access', route: `${CONSOLE_BASE_URL}/settings` },
];

export const BUILT_IN_GLOBAL_ADMIN_ROLE_ID = 'role-admin' as const;

/** Deterministic built-in role ID; ADMIN is global, workspace presets include workspaceId. */
export function builtInRoleId(
  role: UserRole,
  workspaceId: WorkspaceId | null,
): string {
  if (role === 'ADMIN') return BUILT_IN_GLOBAL_ADMIN_ROLE_ID;
  const scope = workspaceId ?? 'ws-default';
  return `${scope}:role-${role.toLowerCase()}`;
}

export const BUILT_IN_ROLE_PERMISSIONS: Readonly<
  Record<UserRole, readonly AccessPermission[]>
> = {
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

export const AccessRoleSchema = z
  .object({
    id: IdSchema,
    workspaceId: WorkspaceIdSchema.nullable(),
    name: z.string().trim().min(2).max(48),
    description: z.string().trim().max(240).nullable().default(null),
    builtInRole: UserRoleSchema.nullable().default(null),
    isLocked: z.boolean(),
    archivedAt: ISODateSchema.nullable().default(null),
    createdAt: ISODateSchema,
    updatedAt: ISODateSchema,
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

export type AccessRole = z.infer<typeof AccessRoleSchema>;

export const AccessGrantSchema = z
  .object({
    id: IdSchema,
    workspaceId: WorkspaceIdSchema.nullable(),
    roleId: IdSchema,
    permission: AccessPermissionSchema,
    resource: AccessResourceSchema,
    action: AccessActionSchema,
    effect: z.literal('ALLOW'),
    createdAt: ISODateSchema,
  })
  .superRefine((grant, context) => {
    const spec = ACCESS_PERMISSION_SPECS[grant.permission];
    if (grant.resource !== spec.resource || grant.action !== spec.action) {
      context.addIssue({
        code: 'custom',
        message:
          'Grant resource and action must match the closed permission catalog.',
        path: ['permission'],
      });
    }
  });

export type AccessGrant = z.infer<typeof AccessGrantSchema>;

/** Single-role-per-user assignment scoped to a workspace (or global ADMIN). */
export const UserRoleAssignmentSchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema.nullable(),
  userId: IdSchema,
  roleId: IdSchema,
  assignedByUserId: IdSchema,
  assignedAt: ISODateSchema,
  updatedAt: ISODateSchema,
});

export type UserRoleAssignment = z.infer<typeof UserRoleAssignmentSchema>;

export const CreateCustomRoleInputSchema = z.object({
  workspaceId: WorkspaceIdSchema,
  name: z.string().trim().min(2).max(48),
  description: z.string().trim().max(240).nullable().default(null),
  permissions: z.array(AccessPermissionSchema).default([]),
});

export type CreateCustomRoleInput = z.input<typeof CreateCustomRoleInputSchema>;

export const UpdateCustomRoleInputSchema = z
  .object({
    name: z.string().trim().min(2).max(48).optional(),
    description: z.string().trim().max(240).nullable().optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: 'At least one custom role field must be provided.',
  });

export type UpdateCustomRoleInput = z.infer<typeof UpdateCustomRoleInputSchema>;

export const UpdateRoleGrantsInputSchema = z.object({
  permissions: z.array(AccessPermissionSchema),
});

export type UpdateRoleGrantsInput = z.infer<typeof UpdateRoleGrantsInputSchema>;

export const AssignUserRoleInputSchema = z.object({
  userId: IdSchema,
  workspaceId: WorkspaceIdSchema.nullable(),
  roleId: IdSchema,
});

export type AssignUserRoleInput = z.infer<typeof AssignUserRoleInputSchema>;
