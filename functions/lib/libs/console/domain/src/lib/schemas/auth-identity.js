"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TotpCredentialMetadataSchema = exports.TotpEnrollmentStatusSchema = exports.TOTP_ENROLLMENT_STATUSES = exports.PasswordChangeInputSchema = exports.ReauthenticateForCredentialChangeInputSchema = exports.PasswordCredentialMetadataSchema = exports.PasswordInputSchema = exports.WorkspaceMembershipSchema = exports.MembershipStatusSchema = exports.MEMBERSHIP_STATUSES = exports.WorkspaceOnboardingStatusSchema = exports.WORKSPACE_ONBOARDING_STATUSES = exports.AccountStatusSchema = exports.ACCOUNT_STATUSES = exports.ActorContextSchema = exports.ActorRefSchema = exports.WorkspaceRoleSchema = exports.WORKSPACE_ROLES = exports.IdentityRefSchema = exports.AuthEmailAddressSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
/**
 * Phase 00 provider-neutral identity schemas (Plan Section B).
 *
 * Persisted/public schemas in this module are strict and carry no raw
 * passwords, activation codes, TOTP codes/secrets, bearer tokens, Firebase
 * SDK objects, or provider-specific claims. Password/TOTP values appear
 * only in explicitly named transient input schemas.
 */
/** Normalized (trimmed, lower-cased) email address used as the login identifier. */
exports.AuthEmailAddressSchema = zod_1.z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(zod_1.z.email());
/** Minimal trusted identity reference; never a caller-supplied authority. */
exports.IdentityRefSchema = zod_1.z
    .object({
    userId: id_1.IdSchema,
    email: exports.AuthEmailAddressSchema,
})
    .strict();
/** Roles that may be granted inside a single workspace. Platform `ADMIN` is global. */
exports.WORKSPACE_ROLES = ['CASHIER', 'OWNER'];
exports.WorkspaceRoleSchema = zod_1.z.enum(exports.WORKSPACE_ROLES);
/**
 * Verified actor resolved at the trusted boundary, discriminated by scope.
 * A workspace actor is bound to one workspace; the global actor is the
 * platform `ADMIN`. Actor identity must be derived from a verified
 * session/token at the trusted boundary, never from caller-supplied fields.
 */
exports.ActorRefSchema = zod_1.z.discriminatedUnion('scope', [
    zod_1.z
        .object({
        scope: zod_1.z.literal('GLOBAL'),
        userId: id_1.IdSchema,
        email: exports.AuthEmailAddressSchema,
        platformRole: zod_1.z.literal('ADMIN'),
    })
        .strict(),
    zod_1.z
        .object({
        scope: zod_1.z.literal('WORKSPACE'),
        userId: id_1.IdSchema,
        email: exports.AuthEmailAddressSchema,
        workspaceId: workspace_1.WorkspaceIdSchema,
        workspaceRole: exports.WorkspaceRoleSchema,
    })
        .strict(),
]);
/**
 * Resolved actor plus the currently selected workspace context.
 * The selection is context only, never authority: a workspace actor's
 * active workspace must be its own; a global actor may select any workspace.
 */
exports.ActorContextSchema = zod_1.z
    .object({
    actor: exports.ActorRefSchema,
    activeWorkspaceId: workspace_1.WorkspaceIdSchema.nullable(),
})
    .strict()
    .superRefine((context, refineContext) => {
    if (context.actor.scope === 'WORKSPACE' &&
        context.activeWorkspaceId !== context.actor.workspaceId) {
        refineContext.addIssue({
            code: 'custom',
            message: 'A workspace actor can only select its own workspace as active context.',
            path: ['activeWorkspaceId'],
        });
    }
});
/** Identity-global account lifecycle (POLICY §5.1). */
exports.ACCOUNT_STATUSES = [
    'PENDING_ACTIVATION',
    'ACTIVE',
    'SUSPENDED',
    'REVOKED',
    'DISABLED',
    'DELETED',
];
exports.AccountStatusSchema = zod_1.z.enum(exports.ACCOUNT_STATUSES);
/**
 * Workspace onboarding lifecycle (POLICY §5.2). Distinct from the legacy
 * `WorkspaceStatusSchema` (`SETUP_PENDING`/`READY`) used by the existing
 * console workspace model, which is preserved unchanged.
 */
exports.WORKSPACE_ONBOARDING_STATUSES = ['PENDING', 'ACTIVE'];
exports.WorkspaceOnboardingStatusSchema = zod_1.z.enum(exports.WORKSPACE_ONBOARDING_STATUSES);
/** Workspace membership lifecycle (Plan Section B; POLICY §5.1 defers states here). */
exports.MEMBERSHIP_STATUSES = [
    'PENDING',
    'ACTIVE',
    'SUSPENDED',
    'REVOKED',
];
exports.MembershipStatusSchema = zod_1.z.enum(exports.MEMBERSHIP_STATUSES);
/**
 * Server-controlled binding between a user and one workspace.
 * Membership suspension/revocation is workspace-scoped and does not change
 * the identity-global account status. `ADMIN` is never a membership role.
 */
exports.WorkspaceMembershipSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    userId: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    role: exports.WorkspaceRoleSchema,
    status: exports.MembershipStatusSchema,
    joinedAt: date_1.ISODateSchema.nullable(),
    createdAt: date_1.ISODateSchema,
    updatedAt: date_1.ISODateSchema,
})
    .strict();
/**
 * Transient password input only: Firebase Auth's native policy is a
 * six-character minimum with no extra character-class requirements and no
 * separate client-only policy. Never persist, log, or return this value.
 */
exports.PasswordInputSchema = zod_1.z
    .string()
    .min(6, 'Password must be at least 6 characters long.');
/**
 * Persisted password credential metadata only. Verification parameters and
 * password hashes/verifiers belong exclusively to the trusted identity
 * provider and never appear in application data (POLICY §2).
 */
exports.PasswordCredentialMetadataSchema = zod_1.z
    .object({
    userId: id_1.IdSchema,
    passwordSetAt: date_1.ISODateSchema.nullable(),
    passwordChangedAt: date_1.ISODateSchema.nullable(),
    failedAttempts: zod_1.z.int().nonnegative(),
    cooldownUntil: date_1.ISODateSchema.nullable(),
    updatedAt: date_1.ISODateSchema,
})
    .strict()
    .superRefine((metadata, context) => {
    if (metadata.passwordChangedAt !== null &&
        metadata.passwordSetAt === null) {
        context.addIssue({
            code: 'custom',
            message: 'A changed password must have been set before the change.',
            path: ['passwordChangedAt'],
        });
    }
});
/** Current-password reauthentication, required only for credential changes. */
exports.ReauthenticateForCredentialChangeInputSchema = zod_1.z
    .object({
    currentPassword: exports.PasswordInputSchema,
})
    .strict();
/** Authenticated password change; requires current-password reauthentication online. */
exports.PasswordChangeInputSchema = zod_1.z
    .object({
    currentPassword: exports.PasswordInputSchema,
    newPassword: exports.PasswordInputSchema,
})
    .strict();
/** Platform `ADMIN` TOTP enrollment lifecycle (metadata only; no secret/code). */
exports.TOTP_ENROLLMENT_STATUSES = ['NOT_ENROLLED', 'ENROLLED'];
exports.TotpEnrollmentStatusSchema = zod_1.z.enum(exports.TOTP_ENROLLMENT_STATUSES);
/** Persisted TOTP metadata only; enrollment/challenge codes are transient inputs. */
exports.TotpCredentialMetadataSchema = zod_1.z
    .object({
    userId: id_1.IdSchema,
    status: exports.TotpEnrollmentStatusSchema,
    enrolledAt: date_1.ISODateSchema.nullable(),
    updatedAt: date_1.ISODateSchema,
})
    .strict()
    .superRefine((metadata, context) => {
    if ((metadata.status === 'ENROLLED') !== (metadata.enrolledAt !== null)) {
        context.addIssue({
            code: 'custom',
            message: 'Enrolled TOTP metadata must carry the enrollment timestamp; unenrolled metadata must not.',
            path: ['enrolledAt'],
        });
    }
});
//# sourceMappingURL=auth-identity.js.map