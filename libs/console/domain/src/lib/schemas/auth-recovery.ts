import { z } from 'zod';

import { AuthEmailAddressSchema, WorkspaceRoleSchema } from './auth-identity';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

/**
 * Phase 00 privileged recovery and revocation inputs.
 *
 * Initiating actors are resolved from the verified session at the trusted
 * boundary and are deliberately not caller-supplied input fields. No input
 * here carries a password: an `ADMIN` may send a password-reset email but
 * can never view or directly set a user's password (POLICY §7).
 */

/** Self-service password-reset request; the response must not reveal account existence. */
export const PasswordResetRequestInputSchema = z
  .object({
    email: AuthEmailAddressSchema,
  })
  .strict();

export type PasswordResetRequestInput = z.infer<
  typeof PasswordResetRequestInputSchema
>;

/**
 * Platform `ADMIN`-initiated password reset for a target user: sends a
 * Firebase password-reset email, audited and notified. Contains no
 * password field by design.
 */
export const AdminPasswordResetInputSchema = z
  .object({
    targetUserId: IdSchema,
  })
  .strict();

export type AdminPasswordResetInput = z.infer<
  typeof AdminPasswordResetInputSchema
>;

/**
 * Workspace access/ownership transfer to another user in the workspace.
 * Audited and notified; the trusted boundary rechecks authority, current
 * state, and last-`OWNER` protection at commit time (POLICY §7).
 */
export const WorkspaceAccessTransferInputSchema = z
  .object({
    workspaceId: WorkspaceIdSchema,
    toUserId: IdSchema,
    role: WorkspaceRoleSchema,
  })
  .strict();

export type WorkspaceAccessTransferInput = z.infer<
  typeof WorkspaceAccessTransferInputSchema
>;

/** Workspace `OWNER` adjustment of workspace-level transfer permissions. */
export const UpdateWorkspaceTransferPermissionInputSchema = z
  .object({
    workspaceId: WorkspaceIdSchema,
    transfersAllowed: z.boolean(),
  })
  .strict();

export type UpdateWorkspaceTransferPermissionInput = z.infer<
  typeof UpdateWorkspaceTransferPermissionInputSchema
>;

/**
 * Recovery of an unavailable platform `ADMIN` through verified support
 * recovery with second-person approval, notification, and audit
 * (POLICY §7). The approver is a second operator distinct from both the
 * target `ADMIN` (checked here) and the requesting actor (checked at the
 * trusted boundary, where the actor is resolved).
 */
export const AdminSupportRecoveryInputSchema = z
  .object({
    targetAdminUserId: IdSchema,
    approverUserId: IdSchema,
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

export type AdminSupportRecoveryInput = z.infer<
  typeof AdminSupportRecoveryInputSchema
>;

/** Revoke one session (for example on password reset or device loss). */
export const RevokeSessionInputSchema = z
  .object({
    sessionId: IdSchema,
  })
  .strict();

export type RevokeSessionInput = z.infer<typeof RevokeSessionInputSchema>;

/** Suspend a workspace membership; workspace-scoped, never a global account change. */
export const SuspendMembershipInputSchema = z
  .object({
    membershipId: IdSchema,
  })
  .strict();

export type SuspendMembershipInput = z.infer<
  typeof SuspendMembershipInputSchema
>;

/** Revoke a workspace membership. Closing the last active `OWNER` is denied at the trusted boundary. */
export const RevokeMembershipInputSchema = z
  .object({
    membershipId: IdSchema,
  })
  .strict();

export type RevokeMembershipInput = z.infer<typeof RevokeMembershipInputSchema>;

/** Platform `ADMIN` revocation of global account access (identity-global). */
export const RevokeAccountAccessInputSchema = z
  .object({
    userId: IdSchema,
  })
  .strict();

export type RevokeAccountAccessInput = z.infer<
  typeof RevokeAccountAccessInputSchema
>;
