import { z } from 'zod';

import {
  AuthEmailAddressSchema,
  PasswordInputSchema,
  WorkspaceRoleSchema,
} from './auth-identity';
import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

/**
 * Phase 00 invite-only onboarding and first-`ADMIN` bootstrap schemas.
 * There is no public self-sign-up. Invitation links are one-time, bound to
 * the invited email, and expire after 7 days (POLICY §10). Raw invitation
 * tokens/codes appear only in transient consume inputs, never in metadata
 * or public results.
 */

/** Invitation lifetime in days (POLICY §10). */
export const AUTH_INVITATION_TTL_DAYS = 7;
export const AUTH_INVITATION_TTL_MS =
  AUTH_INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000;

/** Whom an invitation is for: the initial workspace `OWNER` or a workspace member. */
export const INVITATION_PURPOSES = [
  'INITIAL_WORKSPACE_OWNER',
  'WORKSPACE_MEMBER',
] as const;

export const InvitationPurposeSchema = z.enum(INVITATION_PURPOSES);
export type InvitationPurpose = z.infer<typeof InvitationPurposeSchema>;

export const INVITATION_STATUSES = [
  'PENDING',
  'CONSUMED',
  'EXPIRED',
  'REVOKED',
] as const;

export const InvitationStatusSchema = z.enum(INVITATION_STATUSES);
export type InvitationStatus = z.infer<typeof InvitationStatusSchema>;

/**
 * Persisted invitation metadata (no raw token/code). Consumption, expiry,
 * revocation, and reissue are audited transitions (POLICY §10); reissue
 * revokes the previous invitation, whose link then cannot be used.
 */
export const AuthInvitationSchema = z
  .object({
    id: IdSchema,
    email: AuthEmailAddressSchema,
    workspaceId: WorkspaceIdSchema,
    purpose: InvitationPurposeSchema,
    invitedRole: WorkspaceRoleSchema,
    invitedByUserId: IdSchema,
    status: InvitationStatusSchema,
    issuedAt: ISODateSchema,
    expiresAt: ISODateSchema,
    consumedAt: ISODateSchema.nullable(),
    revokedAt: ISODateSchema.nullable(),
    updatedAt: ISODateSchema,
  })
  .strict()
  .superRefine((invitation, context) => {
    if (
      invitation.purpose === 'INITIAL_WORKSPACE_OWNER' &&
      invitation.invitedRole !== 'OWNER'
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'An initial workspace owner invitation must invite the OWNER role.',
        path: ['invitedRole'],
      });
    }
    if (
      invitation.status === 'CONSUMED' &&
      (invitation.consumedAt === null || invitation.revokedAt !== null)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'A consumed invitation must carry consumedAt and must not be revoked.',
        path: ['consumedAt'],
      });
    }
    if (
      invitation.status === 'REVOKED' &&
      (invitation.revokedAt === null || invitation.consumedAt !== null)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'A revoked invitation must carry revokedAt and must not be consumed.',
        path: ['revokedAt'],
      });
    }
    if (
      (invitation.status === 'PENDING' ||
        invitation.status === 'EXPIRED') &&
      (invitation.consumedAt !== null || invitation.revokedAt !== null)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'Pending or expired invitations must not carry consumedAt or revokedAt.',
        path: ['status'],
      });
    }
  });

export type AuthInvitation = z.infer<typeof AuthInvitationSchema>;

/**
 * Issue-invitation input. The inviter is resolved from the verified actor
 * at the trusted boundary (`ADMIN` for an initial `OWNER`, the workspace
 * `OWNER` for members) and is therefore not a caller-supplied field.
 */
export const IssueInvitationInputSchema = z
  .object({
    email: AuthEmailAddressSchema,
    workspaceId: WorkspaceIdSchema,
    purpose: InvitationPurposeSchema,
    invitedRole: WorkspaceRoleSchema,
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

export type IssueInvitationInput = z.infer<typeof IssueInvitationInputSchema>;

/** Revoke a pending invitation; its link can no longer be consumed. */
export const RevokeInvitationInputSchema = z
  .object({
    invitationId: IdSchema,
  })
  .strict();

export type RevokeInvitationInput = z.infer<typeof RevokeInvitationInputSchema>;

/** Reissue an invitation; the previous invitation/token is immediately invalidated. */
export const ReissueInvitationInputSchema = z
  .object({
    invitationId: IdSchema,
  })
  .strict();

export type ReissueInvitationInput = z.infer<
  typeof ReissueInvitationInputSchema
>;

/**
 * Transient invitation-consumption input: one-time link proof bound to the
 * invited email, plus the invitee's chosen password. The invitee must
 * verify the email and set a password before the account becomes `ACTIVE`.
 * Never persist the token or password.
 */
export const ConsumeInvitationInputSchema = z
  .object({
    invitationToken: z.string().trim().min(1).max(2048),
    email: AuthEmailAddressSchema,
    password: PasswordInputSchema,
  })
  .strict();

export type ConsumeInvitationInput = z.infer<
  typeof ConsumeInvitationInputSchema
>;

/**
 * First platform `ADMIN` bootstrap lifecycle. `COMPLETED` permanently
 * disables the one-time bootstrap path (POLICY §10).
 */
export const FIRST_ADMIN_BOOTSTRAP_STATUSES = [
  'AVAILABLE',
  'COMPLETED',
] as const;

export const FirstAdminBootstrapStatusSchema = z.enum(
  FIRST_ADMIN_BOOTSTRAP_STATUSES,
);
export type FirstAdminBootstrapStatus = z.infer<
  typeof FirstAdminBootstrapStatusSchema
>;

/** Persisted bootstrap state (no credential material). */
export const FirstAdminBootstrapStateSchema = z
  .object({
    status: FirstAdminBootstrapStatusSchema,
    completedAt: ISODateSchema.nullable(),
    completedByUserId: IdSchema.nullable(),
  })
  .strict()
  .superRefine((state, context) => {
    const hasCompletionRecord =
      state.completedAt !== null && state.completedByUserId !== null;
    const hasPartialCompletionRecord =
      (state.completedAt === null) !== (state.completedByUserId === null);
    if (
      hasPartialCompletionRecord ||
      (state.status === 'COMPLETED') !== hasCompletionRecord
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'A completed bootstrap must carry its completion timestamp and operator; an available bootstrap must carry neither.',
        path: ['completedAt'],
      });
    }
  });

export type FirstAdminBootstrapState = z.infer<
  typeof FirstAdminBootstrapStateSchema
>;

/**
 * Transient first-`ADMIN` bootstrap input, executed only via the restricted
 * trusted operator path (no public route may create a platform `ADMIN`).
 * Email verification, password setup, and TOTP enrollment must complete
 * before platform `ADMIN` access is granted.
 */
export const FirstAdminBootstrapInputSchema = z
  .object({
    email: AuthEmailAddressSchema,
    password: PasswordInputSchema,
  })
  .strict();

export type FirstAdminBootstrapInput = z.infer<
  typeof FirstAdminBootstrapInputSchema
>;
