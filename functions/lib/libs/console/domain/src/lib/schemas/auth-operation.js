"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RevokeAccountAccessOperationInputSchema = exports.RevokeMembershipOperationInputSchema = exports.SuspendMembershipOperationInputSchema = exports.RecoverAdminSupportOperationInputSchema = exports.UpdateWorkspaceTransferPermissionOperationInputSchema = exports.TransferWorkspaceAccessOperationInputSchema = exports.InitiateAdminPasswordResetOperationInputSchema = exports.ConsumeInvitationOperationInputSchema = exports.ReissueInvitationOperationInputSchema = exports.RevokeInvitationOperationInputSchema = exports.IssueInvitationOperationInputSchema = exports.BootstrapFirstAdminOperationInputSchema = exports.RevokeSessionOperationInputSchema = exports.RefreshSessionOperationInputSchema = exports.ReadSessionOperationInputSchema = exports.SignOutOperationInputSchema = exports.UnlockPasswordOperationInputSchema = exports.LockSessionOperationInputSchema = exports.ChangePasswordOperationInputSchema = exports.VerifyTotpChallengeOperationInputSchema = exports.EnrollTotpOperationInputSchema = exports.IdempotencyKeySchema = exports.AcceptedOperationSchema = exports.AuthOperationErrorSchema = exports.AuthOperationErrorCodeSchema = exports.AUTH_OPERATION_ERROR_CODES = void 0;
exports.makeAuthOperationResultSchema = makeAuthOperationResultSchema;
const zod_1 = require("zod");
const auth_identity_1 = require("./auth-identity");
const auth_invitation_1 = require("./auth-invitation");
const auth_session_1 = require("./auth-session");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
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
exports.AUTH_OPERATION_ERROR_CODES = [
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
];
exports.AuthOperationErrorCodeSchema = zod_1.z.enum(exports.AUTH_OPERATION_ERROR_CODES);
exports.AuthOperationErrorSchema = zod_1.z
    .object({
    code: exports.AuthOperationErrorCodeSchema,
    retryAfterSeconds: zod_1.z.int().nonnegative().optional(),
})
    .strict();
function makeAuthOperationResultSchema(valueSchema) {
    return zod_1.z.union([
        zod_1.z
            .object({
            outcome: zod_1.z.literal('SUCCEEDED'),
            value: valueSchema,
        })
            .strict(),
        zod_1.z
            .object({
            outcome: zod_1.z.literal('FAILED'),
            error: exports.AuthOperationErrorSchema,
        })
            .strict(),
    ]);
}
/** Generic acknowledgement for operations with no public result payload. */
exports.AcceptedOperationSchema = zod_1.z
    .object({
    accepted: zod_1.z.literal(true),
})
    .strict();
/** Client-generated opaque replay-protection key for state-changing operations. */
exports.IdempotencyKeySchema = zod_1.z.string().trim().min(1).max(128);
/** TOTP enrollment confirmation within an established (bootstrap/pending) context. */
exports.EnrollTotpOperationInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
    code: auth_session_1.AdminTotpEnrollmentInputSchema.shape.code,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
/** TOTP challenge attempt for an `MFA_PENDING` session (attempt, no idempotency key). */
exports.VerifyTotpChallengeOperationInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
    code: auth_session_1.TotpCodeInputSchema,
})
    .strict();
/** Password change with current-password reauthentication (credential change only). */
exports.ChangePasswordOperationInputSchema = zod_1.z
    .object({
    currentPassword: auth_identity_1.PasswordInputSchema,
    newPassword: auth_identity_1.PasswordInputSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
exports.LockSessionOperationInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
/** Password-only unlock attempt for the current locked session (no email/PIN field). */
exports.UnlockPasswordOperationInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
    password: auth_identity_1.PasswordInputSchema,
})
    .strict();
exports.SignOutOperationInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
exports.ReadSessionOperationInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
})
    .strict();
exports.RefreshSessionOperationInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
exports.RevokeSessionOperationInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
    expectedStatus: auth_session_1.AuthSessionStatusSchema,
})
    .strict();
exports.BootstrapFirstAdminOperationInputSchema = zod_1.z
    .object({
    email: auth_identity_1.AuthEmailAddressSchema,
    password: auth_identity_1.PasswordInputSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
exports.IssueInvitationOperationInputSchema = zod_1.z
    .object({
    email: auth_identity_1.AuthEmailAddressSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    purpose: auth_invitation_1.InvitationPurposeSchema,
    invitedRole: auth_identity_1.WorkspaceRoleSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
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
exports.RevokeInvitationOperationInputSchema = zod_1.z
    .object({
    invitationId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
    expectedStatus: auth_invitation_1.InvitationStatusSchema,
    expectedUpdatedAt: date_1.ISODateSchema.optional(),
})
    .strict();
exports.ReissueInvitationOperationInputSchema = zod_1.z
    .object({
    invitationId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
    expectedStatus: auth_invitation_1.InvitationStatusSchema,
    expectedUpdatedAt: date_1.ISODateSchema.optional(),
})
    .strict();
exports.ConsumeInvitationOperationInputSchema = zod_1.z
    .object({
    invitationToken: zod_1.z.string().trim().min(1).max(2048),
    email: auth_identity_1.AuthEmailAddressSchema,
    password: auth_identity_1.PasswordInputSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
exports.InitiateAdminPasswordResetOperationInputSchema = zod_1.z
    .object({
    targetUserId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
exports.TransferWorkspaceAccessOperationInputSchema = zod_1.z
    .object({
    workspaceId: workspace_1.WorkspaceIdSchema,
    toUserId: id_1.IdSchema,
    role: auth_identity_1.WorkspaceRoleSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
    expectedStatus: auth_identity_1.MembershipStatusSchema.optional(),
    expectedUpdatedAt: date_1.ISODateSchema.optional(),
})
    .strict();
exports.UpdateWorkspaceTransferPermissionOperationInputSchema = zod_1.z
    .object({
    workspaceId: workspace_1.WorkspaceIdSchema,
    transfersAllowed: zod_1.z.boolean(),
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
exports.RecoverAdminSupportOperationInputSchema = zod_1.z
    .object({
    targetAdminUserId: id_1.IdSchema,
    approverUserId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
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
exports.SuspendMembershipOperationInputSchema = zod_1.z
    .object({
    membershipId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
    expectedStatus: auth_identity_1.MembershipStatusSchema,
    expectedUpdatedAt: date_1.ISODateSchema.optional(),
})
    .strict();
exports.RevokeMembershipOperationInputSchema = zod_1.z
    .object({
    membershipId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
    expectedStatus: auth_identity_1.MembershipStatusSchema,
    expectedUpdatedAt: date_1.ISODateSchema.optional(),
})
    .strict();
exports.RevokeAccountAccessOperationInputSchema = zod_1.z
    .object({
    userId: id_1.IdSchema,
    idempotencyKey: exports.IdempotencyKeySchema,
})
    .strict();
//# sourceMappingURL=auth-operation.js.map