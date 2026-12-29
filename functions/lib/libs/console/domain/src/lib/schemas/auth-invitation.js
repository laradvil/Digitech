"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FirstAdminBootstrapInputSchema = exports.FirstAdminBootstrapStateSchema = exports.FirstAdminBootstrapStatusSchema = exports.FIRST_ADMIN_BOOTSTRAP_STATUSES = exports.ConsumeInvitationInputSchema = exports.ReissueInvitationInputSchema = exports.RevokeInvitationInputSchema = exports.IssueInvitationInputSchema = exports.AuthInvitationSchema = exports.InvitationStatusSchema = exports.INVITATION_STATUSES = exports.InvitationPurposeSchema = exports.INVITATION_PURPOSES = exports.AUTH_INVITATION_TTL_MS = exports.AUTH_INVITATION_TTL_DAYS = void 0;
const zod_1 = require("zod");
const auth_identity_1 = require("./auth-identity");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
/**
 * Phase 00 invite-only onboarding and first-`ADMIN` bootstrap schemas.
 * There is no public self-sign-up. Invitation links are one-time, bound to
 * the invited email, and expire after 7 days (POLICY §10). Raw invitation
 * tokens/codes appear only in transient consume inputs, never in metadata
 * or public results.
 */
/** Invitation lifetime in days (POLICY §10). */
exports.AUTH_INVITATION_TTL_DAYS = 7;
exports.AUTH_INVITATION_TTL_MS = exports.AUTH_INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000;
/** Whom an invitation is for: the initial workspace `OWNER` or a workspace member. */
exports.INVITATION_PURPOSES = [
    'INITIAL_WORKSPACE_OWNER',
    'WORKSPACE_MEMBER',
];
exports.InvitationPurposeSchema = zod_1.z.enum(exports.INVITATION_PURPOSES);
exports.INVITATION_STATUSES = [
    'PENDING',
    'CONSUMED',
    'EXPIRED',
    'REVOKED',
];
exports.InvitationStatusSchema = zod_1.z.enum(exports.INVITATION_STATUSES);
/**
 * Persisted invitation metadata (no raw token/code). Consumption, expiry,
 * revocation, and reissue are audited transitions (POLICY §10); reissue
 * revokes the previous invitation, whose link then cannot be used.
 */
exports.AuthInvitationSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    email: auth_identity_1.AuthEmailAddressSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    purpose: exports.InvitationPurposeSchema,
    invitedRole: auth_identity_1.WorkspaceRoleSchema,
    invitedByUserId: id_1.IdSchema,
    status: exports.InvitationStatusSchema,
    issuedAt: date_1.ISODateSchema,
    expiresAt: date_1.ISODateSchema,
    consumedAt: date_1.ISODateSchema.nullable(),
    revokedAt: date_1.ISODateSchema.nullable(),
    updatedAt: date_1.ISODateSchema,
})
    .strict()
    .superRefine((invitation, context) => {
    if (invitation.purpose === 'INITIAL_WORKSPACE_OWNER' &&
        invitation.invitedRole !== 'OWNER') {
        context.addIssue({
            code: 'custom',
            message: 'An initial workspace owner invitation must invite the OWNER role.',
            path: ['invitedRole'],
        });
    }
    if (invitation.status === 'CONSUMED' &&
        (invitation.consumedAt === null || invitation.revokedAt !== null)) {
        context.addIssue({
            code: 'custom',
            message: 'A consumed invitation must carry consumedAt and must not be revoked.',
            path: ['consumedAt'],
        });
    }
    if (invitation.status === 'REVOKED' &&
        (invitation.revokedAt === null || invitation.consumedAt !== null)) {
        context.addIssue({
            code: 'custom',
            message: 'A revoked invitation must carry revokedAt and must not be consumed.',
            path: ['revokedAt'],
        });
    }
    if ((invitation.status === 'PENDING' || invitation.status === 'EXPIRED') &&
        (invitation.consumedAt !== null || invitation.revokedAt !== null)) {
        context.addIssue({
            code: 'custom',
            message: 'Pending or expired invitations must not carry consumedAt or revokedAt.',
            path: ['status'],
        });
    }
});
/**
 * Issue-invitation input. The inviter is resolved from the verified actor
 * at the trusted boundary (`ADMIN` for an initial `OWNER`, the workspace
 * `OWNER` for members) and is therefore not a caller-supplied field.
 */
exports.IssueInvitationInputSchema = zod_1.z
    .object({
    email: auth_identity_1.AuthEmailAddressSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    purpose: exports.InvitationPurposeSchema,
    invitedRole: auth_identity_1.WorkspaceRoleSchema,
})
    .strict()
    .superRefine((input, context) => {
    if (input.purpose === 'INITIAL_WORKSPACE_OWNER' &&
        input.invitedRole !== 'OWNER') {
        context.addIssue({
            code: 'custom',
            message: 'An initial workspace owner invitation must invite the OWNER role.',
            path: ['invitedRole'],
        });
    }
});
/** Revoke a pending invitation; its link can no longer be consumed. */
exports.RevokeInvitationInputSchema = zod_1.z
    .object({
    invitationId: id_1.IdSchema,
})
    .strict();
/** Reissue an invitation; the previous invitation/token is immediately invalidated. */
exports.ReissueInvitationInputSchema = zod_1.z
    .object({
    invitationId: id_1.IdSchema,
})
    .strict();
/**
 * Transient invitation-consumption input: one-time link proof bound to the
 * invited email, plus the invitee's chosen password. The invitee must
 * verify the email and set a password before the account becomes `ACTIVE`.
 * Never persist the token or password.
 */
exports.ConsumeInvitationInputSchema = zod_1.z
    .object({
    invitationToken: zod_1.z.string().trim().min(1).max(2048),
    email: auth_identity_1.AuthEmailAddressSchema,
    password: auth_identity_1.PasswordInputSchema,
})
    .strict();
/**
 * First platform `ADMIN` bootstrap lifecycle. `COMPLETED` permanently
 * disables the one-time bootstrap path (POLICY §10).
 */
exports.FIRST_ADMIN_BOOTSTRAP_STATUSES = [
    'AVAILABLE',
    'COMPLETED',
];
exports.FirstAdminBootstrapStatusSchema = zod_1.z.enum(exports.FIRST_ADMIN_BOOTSTRAP_STATUSES);
/** Persisted bootstrap state (no credential material). */
exports.FirstAdminBootstrapStateSchema = zod_1.z
    .object({
    status: exports.FirstAdminBootstrapStatusSchema,
    completedAt: date_1.ISODateSchema.nullable(),
    completedByUserId: id_1.IdSchema.nullable(),
})
    .strict()
    .superRefine((state, context) => {
    const hasCompletionRecord = state.completedAt !== null && state.completedByUserId !== null;
    const hasPartialCompletionRecord = (state.completedAt === null) !== (state.completedByUserId === null);
    if (hasPartialCompletionRecord ||
        (state.status === 'COMPLETED') !== hasCompletionRecord) {
        context.addIssue({
            code: 'custom',
            message: 'A completed bootstrap must carry its completion timestamp and operator; an available bootstrap must carry neither.',
            path: ['completedAt'],
        });
    }
});
/**
 * Transient first-`ADMIN` bootstrap input, executed only via the restricted
 * trusted operator path (no public route may create a platform `ADMIN`).
 * Email verification, password setup, and TOTP enrollment must complete
 * before platform `ADMIN` access is granted.
 */
exports.FirstAdminBootstrapInputSchema = zod_1.z
    .object({
    email: auth_identity_1.AuthEmailAddressSchema,
    password: auth_identity_1.PasswordInputSchema,
})
    .strict();
//# sourceMappingURL=auth-invitation.js.map