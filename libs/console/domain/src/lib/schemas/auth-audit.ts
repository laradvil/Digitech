import { z } from 'zod';

import { ActorRefSchema } from './auth-identity';
import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

/**
 * Phase 00 auth audit event schema.
 *
 * Every privileged, lifecycle, membership, invitation, recovery, and
 * revocation transition is written as a trusted, immutable audit event
 * with actor, workspace, operation, target, and server timestamp
 * (POLICY §11). Metadata is redacted scalar detail only: credential or
 * secret-bearing keys are rejected, and values must never contain
 * passwords, codes, tokens, hashes, or other secret material.
 */

export const AUTH_AUDIT_OPERATIONS = [
  'ADMIN_BOOTSTRAP_COMPLETED',
  'ADMIN_SUPPORT_RECOVERY_COMPLETED',
  'ADMIN_TOTP_ENROLLED',
  'INVITATION_ISSUED',
  'INVITATION_CONSUMED',
  'INVITATION_EXPIRED',
  'INVITATION_REVOKED',
  'INVITATION_REISSUED',
  'ACCOUNT_ACTIVATED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_REINSTATED',
  'ACCOUNT_DISABLED',
  'ACCOUNT_REENABLED',
  'ACCOUNT_REVOKED',
  'ACCOUNT_DELETED',
  'MEMBERSHIP_SUSPENDED',
  'MEMBERSHIP_REACTIVATED',
  'MEMBERSHIP_REVOKED',
  'PASSWORD_RESET_INITIATED',
  'PASSWORD_CHANGED',
  'WORKSPACE_ACTIVATED',
  'WORKSPACE_ACCESS_TRANSFERRED',
  'WORKSPACE_TRANSFER_PERMISSION_UPDATED',
  'SESSION_REVOKED',
] as const;

export const AuthAuditOperationSchema = z.enum(AUTH_AUDIT_OPERATIONS);
export type AuthAuditOperation = z.infer<typeof AuthAuditOperationSchema>;

export const AUTH_AUDIT_TARGET_TYPES = [
  'ACCOUNT',
  'WORKSPACE',
  'MEMBERSHIP',
  'INVITATION',
  'SESSION',
  'BOOTSTRAP',
] as const;

export const AuthAuditTargetTypeSchema = z.enum(AUTH_AUDIT_TARGET_TYPES);
export type AuthAuditTargetType = z.infer<typeof AuthAuditTargetTypeSchema>;

/** Redacted scalar audit metadata values; nested objects/arrays are not audit detail. */
export const AuthAuditMetadataValueSchema = z.union([
  z.string().max(500),
  z.number(),
  z.boolean(),
  z.null(),
]);

export type AuthAuditMetadataValue = z.infer<
  typeof AuthAuditMetadataValueSchema
>;

export const AuthAuditMetadataSchema = z.record(
  z.string().min(1).max(120),
  AuthAuditMetadataValueSchema,
);

export type AuthAuditMetadata = z.infer<typeof AuthAuditMetadataSchema>;

const SECRET_METADATA_KEYS = new Set([
  'password',
  'currentpassword',
  'newpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'bearer',
  'authorization',
  'cookie',
  'secret',
  'totpsecret',
  'code',
  'activationcode',
  'pin',
  'hash',
  'codehash',
  'salt',
  'passwordhash',
  'verifier',
]);

function hasSecretMetadataKey(metadata: AuthAuditMetadata): boolean {
  return Object.keys(metadata).some((key) =>
    SECRET_METADATA_KEYS.has(key.toLowerCase().replace(/[^a-z0-9]/g, '')),
  );
}

const AuthAuditEventBaseSchema = z
  .object({
    id: IdSchema,
    actor: ActorRefSchema.nullable(),
    workspaceId: WorkspaceIdSchema.nullable(),
    operation: AuthAuditOperationSchema,
    targetType: AuthAuditTargetTypeSchema,
    targetId: IdSchema,
    serverTimestamp: ISODateSchema,
    metadata: AuthAuditMetadataSchema.nullable(),
  })
  .strict();

type AuthAuditEventShape = Omit<
  z.infer<typeof AuthAuditEventBaseSchema>,
  'id' | 'serverTimestamp'
>;

interface AuthAuditIssue {
  readonly message: string;
  readonly path: readonly string[];
}

function authAuditIssues(event: AuthAuditEventShape): AuthAuditIssue[] {
  const issues: AuthAuditIssue[] = [];
  if (
    event.actor !== null &&
    event.actor.scope === 'WORKSPACE' &&
    event.workspaceId !== event.actor.workspaceId
  ) {
    issues.push({
      message:
        'A workspace actor audit event must be attributed to its own workspace.',
      path: ['workspaceId'],
    });
  }
  if (
    event.targetType === 'WORKSPACE' &&
    event.targetId !== event.workspaceId
  ) {
    issues.push({
      message: 'A workspace target must match the event workspaceId.',
      path: ['targetId'],
    });
  }
  if (event.metadata !== null && hasSecretMetadataKey(event.metadata)) {
    issues.push({
      message:
        'Audit metadata must be redacted and must not contain credential or secret keys.',
      path: ['metadata'],
    });
  }
  return issues;
}

/**
 * Immutable auth audit event. `actor` is the verified-actor snapshot and
 * is `null` only for system-generated events (e.g. invitation expiry).
 * `serverTimestamp` is assigned by the trusted boundary, never the caller.
 */
export const AuthAuditEventSchema = AuthAuditEventBaseSchema.superRefine(
  (event, context) => {
    for (const issue of authAuditIssues(event)) {
      context.addIssue({
        code: 'custom',
        message: issue.message,
        path: [...issue.path],
      });
    }
  },
);

export type AuthAuditEvent = z.infer<typeof AuthAuditEventSchema>;

/**
 * Trusted-boundary write input: the boundary assigns `id` and
 * `serverTimestamp`. Derived from the unrefined base schema because Zod
 * `.omit()` cannot be used on a refined object schema.
 */
export const RecordAuthAuditInputSchema = AuthAuditEventBaseSchema.omit({
  id: true,
  serverTimestamp: true,
}).superRefine((event, context) => {
  for (const issue of authAuditIssues(event)) {
    context.addIssue({
      code: 'custom',
      message: issue.message,
      path: [...issue.path],
    });
  }
});

export type RecordAuthAuditInput = z.infer<typeof RecordAuthAuditInputSchema>;
