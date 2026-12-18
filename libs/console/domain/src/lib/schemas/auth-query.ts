import { z } from 'zod';

import {
  AuthAuditOperationSchema,
  AuthAuditTargetTypeSchema,
  AuthAuditEventSchema,
} from './auth-audit';
import {
  AuthEmailAddressSchema,
  MembershipStatusSchema,
  WorkspaceMembershipSchema,
  WorkspaceRoleSchema,
} from './auth-identity';
import {
  AuthInvitationSchema,
  InvitationPurposeSchema,
  InvitationStatusSchema,
} from './auth-invitation';
import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

/**
 * Tenant-safe, cursor/limit-bounded Phase 00 auth read queries
 * (Plan Section B item 8).
 *
 * Every query carries an explicit tenant scope: the `workspaceId` key is
 * required on the schema (its value is nullable only to express the
 * global scope), so a caller cannot silently omit tenant scoping.
 * Whether a `null` (global) scope or a mismatched workspace is permitted
 * for the calling actor is decided by `authorizeAuthTenantQuery` in
 * `auth-authorization.ts` at the trusted boundary — adapters must run it
 * (together with `resolveTrustedActor`) before executing any query, and
 * Firestore rules/trusted functions must enforce the same scope so
 * cross-workspace data cannot leak through unscoped reads.
 */

export const AUTH_QUERY_MIN_LIMIT = 1;
export const AUTH_QUERY_MAX_LIMIT = 100;
export const AUTH_QUERY_DEFAULT_LIMIT = 50;

/** Bounded page size; defaults to `AUTH_QUERY_DEFAULT_LIMIT`. */
export const AuthQueryLimitSchema = z
  .int()
  .min(AUTH_QUERY_MIN_LIMIT)
  .max(AUTH_QUERY_MAX_LIMIT)
  .default(AUTH_QUERY_DEFAULT_LIMIT);

export type AuthQueryLimit = z.infer<typeof AuthQueryLimitSchema>;

/** Opaque provider-neutral cursor (adapter-encoded, never a record ID). */
export const AuthQueryCursorSchema = z.string().trim().min(1).max(512);

export type AuthQueryCursor = z.infer<typeof AuthQueryCursorSchema>;

/**
 * Canonical cursor page result. `nextCursor` is `null` on the last page;
 * `limit` echoes the server-applied bound.
 */
export function makeAuthCursorPageSchema<T extends z.ZodType>(itemSchema: T) {
  return z
    .object({
      items: z.array(itemSchema),
      nextCursor: AuthQueryCursorSchema.nullable(),
      limit: AuthQueryLimitSchema,
    })
    .strict();
}

export type AuthCursorPage<T> = {
  readonly items: readonly T[];
  readonly nextCursor: AuthQueryCursor | null;
  readonly limit: AuthQueryLimit;
};

export const WorkspaceMembershipQuerySchema = z
  .object({
    /** Explicit tenant scope: workspace ID, or `null` for global (`ADMIN`) scope only. */
    workspaceId: WorkspaceIdSchema.nullable(),
    status: MembershipStatusSchema.optional(),
    role: WorkspaceRoleSchema.optional(),
    userId: IdSchema.optional(),
    cursor: AuthQueryCursorSchema.optional(),
    limit: AuthQueryLimitSchema,
  })
  .strict();

export type WorkspaceMembershipQuery = z.infer<
  typeof WorkspaceMembershipQuerySchema
>;

export const WorkspaceMembershipPageSchema = makeAuthCursorPageSchema(
  WorkspaceMembershipSchema,
);

export type WorkspaceMembershipPage = z.infer<
  typeof WorkspaceMembershipPageSchema
>;

export const AuthInvitationQuerySchema = z
  .object({
    /** Explicit tenant scope: workspace ID, or `null` for global (`ADMIN`) scope only. */
    workspaceId: WorkspaceIdSchema.nullable(),
    status: InvitationStatusSchema.optional(),
    purpose: InvitationPurposeSchema.optional(),
    invitedRole: WorkspaceRoleSchema.optional(),
    email: AuthEmailAddressSchema.optional(),
    cursor: AuthQueryCursorSchema.optional(),
    limit: AuthQueryLimitSchema,
  })
  .strict();

export type AuthInvitationQuery = z.infer<typeof AuthInvitationQuerySchema>;

export const AuthInvitationPageSchema =
  makeAuthCursorPageSchema(AuthInvitationSchema);

export type AuthInvitationPage = z.infer<typeof AuthInvitationPageSchema>;

export const AuthAuditQuerySchema = z
  .object({
    /** Explicit tenant scope: workspace ID, or `null` for global (`ADMIN`) scope only. */
    workspaceId: WorkspaceIdSchema.nullable(),
    operation: AuthAuditOperationSchema.optional(),
    targetType: AuthAuditTargetTypeSchema.optional(),
    targetId: IdSchema.optional(),
    actorUserId: IdSchema.optional(),
    fromTimestamp: ISODateSchema.optional(),
    toTimestamp: ISODateSchema.optional(),
    cursor: AuthQueryCursorSchema.optional(),
    limit: AuthQueryLimitSchema,
  })
  .strict()
  .superRefine((query, context) => {
    if (
      query.fromTimestamp !== undefined &&
      query.toTimestamp !== undefined &&
      Date.parse(query.fromTimestamp) > Date.parse(query.toTimestamp)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'The audit query start timestamp must not be after its end timestamp.',
        path: ['fromTimestamp'],
      });
    }
  });

export type AuthAuditQuery = z.infer<typeof AuthAuditQuerySchema>;

export const AuthAuditPageSchema =
  makeAuthCursorPageSchema(AuthAuditEventSchema);

export type AuthAuditPage = z.infer<typeof AuthAuditPageSchema>;
