import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

/**
 * Phase 00 provider-neutral identity schemas (Plan Section B).
 *
 * Persisted/public schemas in this module are strict and carry no raw
 * passwords, activation codes, TOTP codes/secrets, bearer tokens, Firebase
 * SDK objects, or provider-specific claims. Password/TOTP values appear
 * only in explicitly named transient input schemas.
 */

/** Normalized (trimmed, lower-cased) email address used as the login identifier. */
export const AuthEmailAddressSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());

export type AuthEmailAddress = z.infer<typeof AuthEmailAddressSchema>;

/** Minimal trusted identity reference; never a caller-supplied authority. */
export const IdentityRefSchema = z
  .object({
    userId: IdSchema,
    email: AuthEmailAddressSchema,
  })
  .strict();

export type IdentityRef = z.infer<typeof IdentityRefSchema>;

/** Roles that may be granted inside a single workspace. Platform `ADMIN` is global. */
export const WORKSPACE_ROLES = ['CASHIER', 'OWNER'] as const;

export const WorkspaceRoleSchema = z.enum(WORKSPACE_ROLES);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

/**
 * Verified actor resolved at the trusted boundary, discriminated by scope.
 * A workspace actor is bound to one workspace; the global actor is the
 * platform `ADMIN`. Actor identity must be derived from a verified
 * session/token at the trusted boundary, never from caller-supplied fields.
 */
export const ActorRefSchema = z.discriminatedUnion('scope', [
  z
    .object({
      scope: z.literal('GLOBAL'),
      userId: IdSchema,
      email: AuthEmailAddressSchema,
      platformRole: z.literal('ADMIN'),
    })
    .strict(),
  z
    .object({
      scope: z.literal('WORKSPACE'),
      userId: IdSchema,
      email: AuthEmailAddressSchema,
      workspaceId: WorkspaceIdSchema,
      workspaceRole: WorkspaceRoleSchema,
    })
    .strict(),
]);

export type ActorRef = z.infer<typeof ActorRefSchema>;

/**
 * Resolved actor plus the currently selected workspace context.
 * The selection is context only, never authority: a workspace actor's
 * active workspace must be its own; a global actor may select any workspace.
 */
export const ActorContextSchema = z
  .object({
    actor: ActorRefSchema,
    activeWorkspaceId: WorkspaceIdSchema.nullable(),
  })
  .strict()
  .superRefine((context, refineContext) => {
    if (
      context.actor.scope === 'WORKSPACE' &&
      context.activeWorkspaceId !== context.actor.workspaceId
    ) {
      refineContext.addIssue({
        code: 'custom',
        message:
          'A workspace actor can only select its own workspace as active context.',
        path: ['activeWorkspaceId'],
      });
    }
  });

export type ActorContext = z.infer<typeof ActorContextSchema>;

/** Identity-global account lifecycle (POLICY §5.1). */
export const ACCOUNT_STATUSES = [
  'PENDING_ACTIVATION',
  'ACTIVE',
  'SUSPENDED',
  'REVOKED',
  'DISABLED',
  'DELETED',
] as const;

export const AccountStatusSchema = z.enum(ACCOUNT_STATUSES);
export type AccountStatus = z.infer<typeof AccountStatusSchema>;

/**
 * Workspace onboarding lifecycle (POLICY §5.2). Distinct from the legacy
 * `WorkspaceStatusSchema` (`SETUP_PENDING`/`READY`) used by the existing
 * console workspace model, which is preserved unchanged.
 */
export const WORKSPACE_ONBOARDING_STATUSES = ['PENDING', 'ACTIVE'] as const;

export const WorkspaceOnboardingStatusSchema = z.enum(
  WORKSPACE_ONBOARDING_STATUSES,
);
export type WorkspaceOnboardingStatus = z.infer<
  typeof WorkspaceOnboardingStatusSchema
>;

/** Workspace membership lifecycle (Plan Section B; POLICY §5.1 defers states here). */
export const MEMBERSHIP_STATUSES = [
  'PENDING',
  'ACTIVE',
  'SUSPENDED',
  'REVOKED',
] as const;

export const MembershipStatusSchema = z.enum(MEMBERSHIP_STATUSES);
export type MembershipStatus = z.infer<typeof MembershipStatusSchema>;

/**
 * Server-controlled binding between a user and one workspace.
 * Membership suspension/revocation is workspace-scoped and does not change
 * the identity-global account status. `ADMIN` is never a membership role.
 */
export const WorkspaceMembershipSchema = z
  .object({
    id: IdSchema,
    userId: IdSchema,
    workspaceId: WorkspaceIdSchema,
    role: WorkspaceRoleSchema,
    status: MembershipStatusSchema,
    joinedAt: ISODateSchema.nullable(),
    createdAt: ISODateSchema,
    updatedAt: ISODateSchema,
  })
  .strict();

export type WorkspaceMembership = z.infer<typeof WorkspaceMembershipSchema>;

/**
 * Transient password input only: Firebase Auth's native policy is a
 * six-character minimum with no extra character-class requirements and no
 * separate client-only policy. Never persist, log, or return this value.
 */
export const PasswordInputSchema = z
  .string()
  .min(6, 'Password must be at least 6 characters long.');

export type PasswordInput = z.infer<typeof PasswordInputSchema>;

/**
 * Persisted password credential metadata only. Verification parameters and
 * password hashes/verifiers belong exclusively to the trusted identity
 * provider and never appear in application data (POLICY §2).
 */
export const PasswordCredentialMetadataSchema = z
  .object({
    userId: IdSchema,
    passwordSetAt: ISODateSchema.nullable(),
    passwordChangedAt: ISODateSchema.nullable(),
    failedAttempts: z.int().nonnegative(),
    cooldownUntil: ISODateSchema.nullable(),
    updatedAt: ISODateSchema,
  })
  .strict()
  .superRefine((metadata, context) => {
    if (
      metadata.passwordChangedAt !== null &&
      metadata.passwordSetAt === null
    ) {
      context.addIssue({
        code: 'custom',
        message: 'A changed password must have been set before the change.',
        path: ['passwordChangedAt'],
      });
    }
  });

export type PasswordCredentialMetadata = z.infer<
  typeof PasswordCredentialMetadataSchema
>;

/** Current-password reauthentication, required only for credential changes. */
export const ReauthenticateForCredentialChangeInputSchema = z
  .object({
    currentPassword: PasswordInputSchema,
  })
  .strict();

export type ReauthenticateForCredentialChangeInput = z.infer<
  typeof ReauthenticateForCredentialChangeInputSchema
>;

/** Authenticated password change; requires current-password reauthentication online. */
export const PasswordChangeInputSchema = z
  .object({
    currentPassword: PasswordInputSchema,
    newPassword: PasswordInputSchema,
  })
  .strict();

export type PasswordChangeInput = z.infer<typeof PasswordChangeInputSchema>;

/** Platform `ADMIN` TOTP enrollment lifecycle (metadata only; no secret/code). */
export const TOTP_ENROLLMENT_STATUSES = ['NOT_ENROLLED', 'ENROLLED'] as const;

export const TotpEnrollmentStatusSchema = z.enum(TOTP_ENROLLMENT_STATUSES);
export type TotpEnrollmentStatus = z.infer<typeof TotpEnrollmentStatusSchema>;

/** Persisted TOTP metadata only; enrollment/challenge codes are transient inputs. */
export const TotpCredentialMetadataSchema = z
  .object({
    userId: IdSchema,
    status: TotpEnrollmentStatusSchema,
    enrolledAt: ISODateSchema.nullable(),
    updatedAt: ISODateSchema,
  })
  .strict()
  .superRefine((metadata, context) => {
    if (
      (metadata.status === 'ENROLLED') !== (metadata.enrolledAt !== null)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'Enrolled TOTP metadata must carry the enrollment timestamp; unenrolled metadata must not.',
        path: ['enrolledAt'],
      });
    }
  });

export type TotpCredentialMetadata = z.infer<
  typeof TotpCredentialMetadataSchema
>;
