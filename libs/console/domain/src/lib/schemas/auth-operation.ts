import { z } from 'zod';

import {
  AuthEmailAddressSchema,
  MembershipStatusSchema,
  PasswordInputSchema,
  WorkspaceRoleSchema,
} from './auth-identity';
import {
  InvitationPurposeSchema,
  InvitationStatusSchema,
} from './auth-invitation';
import {
  AdminTotpEnrollmentInputSchema,
  AuthSessionStatusSchema,
  TotpCodeInputSchema,
} from './auth-session';
import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

/**
 * Phase 00 provider-neutral auth operation contracts (Plan Section B):
 * bounded operation failures, the generic discriminated operation result,
 * idempotency keys, and repository operation inputs.
 *
 * Credential-verification attempts (sign-in, TOTP challenge, unlock) keep
 * their specialized result schemas from `auth-session.ts` and carry no
 * idempotency key: replay protection for attempts is the trusted
 * boundary's rate limiting / attempt counters (POLICY §6), not keys.
 * State-changing operations carry an idempotency key plus, where a record
 * has a lifecycle status, an expected-status (and optional expected
 * `updatedAt`) concurrency token rechecked at commit time.
 *
 * No operation input accepts a caller-supplied actor ID, role, grant, or
 * workspace authority: the acting identity is resolved from the verified
 * session at the trusted boundary (see `resolveTrustedActor`).
 */

/**
 * Bounded operation error codes: the enumeration-safe authentication
 * codes plus session/authorization/concurrency outcomes for protected
 * operations. Never adds account-existence or secret detail.
 */
export const AUTH_OPERATION_ERROR_CODES = [
  'INVALID_CREDENTIALS',
  'RATE_LIMITED',
  'SERVICE_UNAVAILABLE',
  'INVALID_OR_EXPIRED_PROOF',
  'SESSION_EXPIRED',
  'SESSION_REVOKED',
  'SESSION_LOCKED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'CONFLICT',
] as const;

export const AuthOperationErrorCodeSchema = z.enum(AUTH_OPERATION_ERROR_CODES);
export type AuthOperationErrorCode = z.infer<
  typeof AuthOperationErrorCodeSchema
>;

export const AuthOperationErrorSchema = z
  .object({
    code: AuthOperationErrorCodeSchema,
    retryAfterSeconds: z.int().nonnegative().optional(),
  })
  .strict();

export type AuthOperationError = z.infer<typeof AuthOperationErrorSchema>;

/** Discriminated operation result: a value, or a bounded failure only. */
export type AuthOperationResult<T> =
  | { readonly outcome: 'SUCCEEDED'; readonly value: T }
  | { readonly outcome: 'FAILED'; readonly error: AuthOperationError };

export function makeAuthOperationResultSchema<T extends z.ZodType>(
  valueSchema: T,
) {
  return z.union([
    z
      .object({
        outcome: z.literal('SUCCEEDED'),
        value: valueSchema,
      })
      .strict(),
    z
      .object({
        outcome: z.literal('FAILED'),
        error: AuthOperationErrorSchema,
      })
      .strict(),
  ]);
}

/** Generic acknowledgement for operations with no public result payload. */
export const AcceptedOperationSchema = z
  .object({
    accepted: z.literal(true),
  })
  .strict();

export type AcceptedOperation = z.infer<typeof AcceptedOperationSchema>;

/** Client-generated opaque replay-protection key for state-changing operations. */
export const IdempotencyKeySchema = z.string().trim().min(1).max(128);

export type IdempotencyKey = z.infer<typeof IdempotencyKeySchema>;

/** TOTP enrollment confirmation within an established (bootstrap/pending) context. */
export const EnrollTotpOperationInputSchema = z
  .object({
    sessionId: IdSchema,
    code: AdminTotpEnrollmentInputSchema.shape.code,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type EnrollTotpOperationInput = z.infer<
  typeof EnrollTotpOperationInputSchema
>;

/** TOTP challenge attempt for an `MFA_PENDING` session (attempt, no idempotency key). */
export const VerifyTotpChallengeOperationInputSchema = z
  .object({
    sessionId: IdSchema,
    code: TotpCodeInputSchema,
  })
  .strict();

export type VerifyTotpChallengeOperationInput = z.infer<
  typeof VerifyTotpChallengeOperationInputSchema
>;

/** Password change with current-password reauthentication (credential change only). */
export const ChangePasswordOperationInputSchema = z
  .object({
    currentPassword: PasswordInputSchema,
    newPassword: PasswordInputSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type ChangePasswordOperationInput = z.infer<
  typeof ChangePasswordOperationInputSchema
>;

export const LockSessionOperationInputSchema = z
  .object({
    sessionId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type LockSessionOperationInput = z.infer<
  typeof LockSessionOperationInputSchema
>;

/** Password-only unlock attempt for the current locked session (no email/PIN field). */
export const UnlockPasswordOperationInputSchema = z
  .object({
    sessionId: IdSchema,
    password: PasswordInputSchema,
  })
  .strict();

export type UnlockPasswordOperationInput = z.infer<
  typeof UnlockPasswordOperationInputSchema
>;

export const SignOutOperationInputSchema = z
  .object({
    sessionId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type SignOutOperationInput = z.infer<typeof SignOutOperationInputSchema>;

export const ReadSessionOperationInputSchema = z
  .object({
    sessionId: IdSchema,
  })
  .strict();

export type ReadSessionOperationInput = z.infer<
  typeof ReadSessionOperationInputSchema
>;

export const RefreshSessionOperationInputSchema = z
  .object({
    sessionId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type RefreshSessionOperationInput = z.infer<
  typeof RefreshSessionOperationInputSchema
>;

export const RevokeSessionOperationInputSchema = z
  .object({
    sessionId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
    expectedStatus: AuthSessionStatusSchema,
  })
  .strict();

export type RevokeSessionOperationInput = z.infer<
  typeof RevokeSessionOperationInputSchema
>;

export const BootstrapFirstAdminOperationInputSchema = z
  .object({
    email: AuthEmailAddressSchema,
    password: PasswordInputSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type BootstrapFirstAdminOperationInput = z.infer<
  typeof BootstrapFirstAdminOperationInputSchema
>;

export const IssueInvitationOperationInputSchema = z
  .object({
    email: AuthEmailAddressSchema,
    workspaceId: WorkspaceIdSchema,
    purpose: InvitationPurposeSchema,
    invitedRole: WorkspaceRoleSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict()
  .superRefine((input, context) => {
    if (
      input.purpose === 'INITIAL_WORKSPACE_OWNER' &&
      input.invitedRole !== 'OWNER'
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'An initial workspace owner invitation must invite the OWNER role.',
        path: ['invitedRole'],
      });
    }
  });

export type IssueInvitationOperationInput = z.infer<
  typeof IssueInvitationOperationInputSchema
>;

export const RevokeInvitationOperationInputSchema = z
  .object({
    invitationId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
    expectedStatus: InvitationStatusSchema,
    expectedUpdatedAt: ISODateSchema.optional(),
  })
  .strict();

export type RevokeInvitationOperationInput = z.infer<
  typeof RevokeInvitationOperationInputSchema
>;

export const ReissueInvitationOperationInputSchema = z
  .object({
    invitationId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
    expectedStatus: InvitationStatusSchema,
    expectedUpdatedAt: ISODateSchema.optional(),
  })
  .strict();

export type ReissueInvitationOperationInput = z.infer<
  typeof ReissueInvitationOperationInputSchema
>;

export const ConsumeInvitationOperationInputSchema = z
  .object({
    invitationToken: z.string().trim().min(1).max(2048),
    email: AuthEmailAddressSchema,
    password: PasswordInputSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type ConsumeInvitationOperationInput = z.infer<
  typeof ConsumeInvitationOperationInputSchema
>;

export const InitiateAdminPasswordResetOperationInputSchema = z
  .object({
    targetUserId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type InitiateAdminPasswordResetOperationInput = z.infer<
  typeof InitiateAdminPasswordResetOperationInputSchema
>;

export const TransferWorkspaceAccessOperationInputSchema = z
  .object({
    workspaceId: WorkspaceIdSchema,
    toUserId: IdSchema,
    role: WorkspaceRoleSchema,
    idempotencyKey: IdempotencyKeySchema,
    expectedStatus: MembershipStatusSchema.optional(),
    expectedUpdatedAt: ISODateSchema.optional(),
  })
  .strict();

export type TransferWorkspaceAccessOperationInput = z.infer<
  typeof TransferWorkspaceAccessOperationInputSchema
>;

export const UpdateWorkspaceTransferPermissionOperationInputSchema = z
  .object({
    workspaceId: WorkspaceIdSchema,
    transfersAllowed: z.boolean(),
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type UpdateWorkspaceTransferPermissionOperationInput = z.infer<
  typeof UpdateWorkspaceTransferPermissionOperationInputSchema
>;

export const RecoverAdminSupportOperationInputSchema = z
  .object({
    targetAdminUserId: IdSchema,
    approverUserId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict()
  .superRefine((input, context) => {
    if (input.approverUserId === input.targetAdminUserId) {
      context.addIssue({
        code: 'custom',
        message:
          'Support recovery requires a second-person approver distinct from the target ADMIN.',
        path: ['approverUserId'],
      });
    }
  });

export type RecoverAdminSupportOperationInput = z.infer<
  typeof RecoverAdminSupportOperationInputSchema
>;

export const SuspendMembershipOperationInputSchema = z
  .object({
    membershipId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
    expectedStatus: MembershipStatusSchema,
    expectedUpdatedAt: ISODateSchema.optional(),
  })
  .strict();

export type SuspendMembershipOperationInput = z.infer<
  typeof SuspendMembershipOperationInputSchema
>;

export const RevokeMembershipOperationInputSchema = z
  .object({
    membershipId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
    expectedStatus: MembershipStatusSchema,
    expectedUpdatedAt: ISODateSchema.optional(),
  })
  .strict();

export type RevokeMembershipOperationInput = z.infer<
  typeof RevokeMembershipOperationInputSchema
>;

export const RevokeAccountAccessOperationInputSchema = z
  .object({
    userId: IdSchema,
    idempotencyKey: IdempotencyKeySchema,
  })
  .strict();

export type RevokeAccountAccessOperationInput = z.infer<
  typeof RevokeAccountAccessOperationInputSchema
>;
