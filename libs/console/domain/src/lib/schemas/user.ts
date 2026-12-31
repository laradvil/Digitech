import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { UserRoleSchema } from './user-role';
import { WorkspaceIdSchema } from './workspace';

export const UserStatusSchema = z.enum([
  'PENDING_ACTIVATION',
  'ACTIVE',
  'SUSPENDED',
]);

export type UserStatus = z.infer<typeof UserStatusSchema>;

export const UserSchema = z
  .object({
    id: IdSchema,
    handle: z.string().trim().lowercase().min(2).max(32),
    displayName: z.string().trim().min(2).max(32),
    email: z.email().min(12),
    role: UserRoleSchema,
    status: UserStatusSchema.default('ACTIVE'),
    workspaceId: WorkspaceIdSchema.nullable(),
    avatarUrl: z.url().nullable().default(null),
    bio: z.string().max(500).nullable().default(null),
    createdAt: ISODateSchema,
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

export type User = z.infer<typeof UserSchema>;

/** Admin/Owner input to provision a user as PENDING_ACTIVATION (never includes a password). */
export const CreateUserInputSchema = z.object({
  handle: z.string().trim().lowercase().min(2).max(32),
  displayName: z.string().trim().min(2).max(32),
  email: z.email().min(12),
  roleId: IdSchema,
  workspaceId: WorkspaceIdSchema.nullable(),
  avatarUrl: z.url().nullable().default(null),
  bio: z.string().max(500).nullable().default(null),
});

export type CreateUserInput = z.input<typeof CreateUserInputSchema>;

/** Editable user profile fields; role, status, and workspaceId use dedicated contracts. */
export const UpdateUserInputSchema = z
  .object({
    displayName: z.string().trim().min(2).max(32).optional(),
    email: z.email().min(12).optional(),
    avatarUrl: z.url().nullable().optional(),
    bio: z.string().max(500).nullable().optional(),
  })
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: 'At least one editable user field must be provided.',
  });

export type UpdateUserInput = z.infer<typeof UpdateUserInputSchema>;

export const UserListQuerySchema = z.object({
  workspaceId: WorkspaceIdSchema.nullable().optional(),
  status: UserStatusSchema.optional(),
  search: z.string().trim().max(120).optional(),
});

export type UserListQuery = z.input<typeof UserListQuerySchema>;
