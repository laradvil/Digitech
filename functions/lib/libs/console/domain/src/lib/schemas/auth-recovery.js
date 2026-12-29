"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RevokeAccountAccessInputSchema = exports.RevokeMembershipInputSchema = exports.SuspendMembershipInputSchema = exports.RevokeSessionInputSchema = exports.AdminSupportRecoveryInputSchema = exports.UpdateWorkspaceTransferPermissionInputSchema = exports.WorkspaceAccessTransferInputSchema = exports.AdminPasswordResetInputSchema = exports.PasswordResetRequestInputSchema = void 0;
const zod_1 = require("zod");
const auth_identity_1 = require("./auth-identity");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
/**
 * Phase 00 privileged recovery and revocation inputs.
 *
 * Initiating actors are resolved from the verified session at the trusted
 * boundary and are deliberately not caller-supplied input fields. No input
 * here carries a password: an `ADMIN` may send a password-reset email but
 * can never view or directly set a user's password (POLICY §7).
 */
/** Self-service password-reset request; the response must not reveal account existence. */
exports.PasswordResetRequestInputSchema = zod_1.z
    .object({
    email: auth_identity_1.AuthEmailAddressSchema,
})
    .strict();
/**
 * Platform `ADMIN`-initiated password reset for a target user: sends a
 * Firebase password-reset email, audited and notified. Contains no
 * password field by design.
 */
exports.AdminPasswordResetInputSchema = zod_1.z
    .object({
    targetUserId: id_1.IdSchema,
})
    .strict();
/**
 * Workspace access/ownership transfer to another user in the workspace.
 * Audited and notified; the trusted boundary rechecks authority, current
 * state, and last-`OWNER` protection at commit time (POLICY §7).
 */
exports.WorkspaceAccessTransferInputSchema = zod_1.z
    .object({
    workspaceId: workspace_1.WorkspaceIdSchema,
    toUserId: id_1.IdSchema,
    role: auth_identity_1.WorkspaceRoleSchema,
})
    .strict();
/** Workspace `OWNER` adjustment of workspace-level transfer permissions. */
exports.UpdateWorkspaceTransferPermissionInputSchema = zod_1.z
    .object({
    workspaceId: workspace_1.WorkspaceIdSchema,
    transfersAllowed: zod_1.z.boolean(),
})
    .strict();
/**
 * Recovery of an unavailable platform `ADMIN` through verified support
 * recovery with second-person approval, notification, and audit
 * (POLICY §7). The approver is a second operator distinct from both the
 * target `ADMIN` (checked here) and the requesting actor (checked at the
 * trusted boundary, where the actor is resolved).
 */
exports.AdminSupportRecoveryInputSchema = zod_1.z
    .object({
    targetAdminUserId: id_1.IdSchema,
    approverUserId: id_1.IdSchema,
})
    .strict()
    .superRefine((input, context) => {
    if (input.approverUserId === input.targetAdminUserId) {
        context.addIssue({
            code: 'custom',
            message: 'Support recovery requires a second-person approver distinct from the target ADMIN.',
            path: ['approverUserId'],
        });
    }
});
/** Revoke one session (for example on password reset or device loss). */
exports.RevokeSessionInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
})
    .strict();
/** Suspend a workspace membership; workspace-scoped, never a global account change. */
exports.SuspendMembershipInputSchema = zod_1.z
    .object({
    membershipId: id_1.IdSchema,
})
    .strict();
/** Revoke a workspace membership. Closing the last active `OWNER` is denied at the trusted boundary. */
exports.RevokeMembershipInputSchema = zod_1.z
    .object({
    membershipId: id_1.IdSchema,
})
    .strict();
/** Platform `ADMIN` revocation of global account access (identity-global). */
exports.RevokeAccountAccessInputSchema = zod_1.z
    .object({
    userId: id_1.IdSchema,
})
    .strict();
//# sourceMappingURL=auth-recovery.js.map