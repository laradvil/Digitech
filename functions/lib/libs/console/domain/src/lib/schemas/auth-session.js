"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SignOutInputSchema = exports.LockSessionInputSchema = exports.PasswordUnlockResultSchema = exports.PasswordUnlockInputSchema = exports.AdminTotpEnrollmentInputSchema = exports.TotpChallengeResultSchema = exports.TotpChallengeInputSchema = exports.TotpCodeInputSchema = exports.EmailPasswordSignInResultSchema = exports.EmailPasswordSignInInputSchema = exports.AuthFailureSchema = exports.AuthErrorCodeSchema = exports.AUTH_ERROR_CODES = exports.AuthSessionStateSchema = exports.RevokedSessionStateSchema = exports.ExpiredSessionStateSchema = exports.LockedSessionStateSchema = exports.ActiveSessionStateSchema = exports.MfaPendingSessionStateSchema = exports.UnauthenticatedSessionStateSchema = exports.AuthSessionStatusSchema = exports.AUTH_SESSION_STATUSES = exports.AUTH_SESSION_MAX_AGE_MS = exports.AUTH_SESSION_MAX_AGE_HOURS = exports.AUTH_SESSION_IDLE_LOCK_MS = exports.AUTH_SESSION_IDLE_LOCK_MINUTES = void 0;
const zod_1 = require("zod");
const auth_identity_1 = require("./auth-identity");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
/**
 * Phase 00 provider-neutral session and authentication-challenge schemas.
 *
 * Session schemas are public results/state snapshots only: they carry an
 * opaque session reference, never a bearer token, provider token/claim, or
 * credential. Password and TOTP values appear only in transient inputs.
 */
/** Idle time after which an `ACTIVE` session auto-locks (POLICY §9). */
exports.AUTH_SESSION_IDLE_LOCK_MINUTES = 15;
exports.AUTH_SESSION_IDLE_LOCK_MS = exports.AUTH_SESSION_IDLE_LOCK_MINUTES * 60 * 1000;
/** Absolute session age after which full email + password sign-in is required. */
exports.AUTH_SESSION_MAX_AGE_HOURS = 12;
exports.AUTH_SESSION_MAX_AGE_MS = exports.AUTH_SESSION_MAX_AGE_HOURS * 60 * 60 * 1000;
/** Session lifecycle states (POLICY §5.3). */
exports.AUTH_SESSION_STATUSES = [
    'UNAUTHENTICATED',
    'MFA_PENDING',
    'ACTIVE',
    'LOCKED',
    'EXPIRED',
    'REVOKED',
];
exports.AuthSessionStatusSchema = zod_1.z.enum(exports.AUTH_SESSION_STATUSES);
exports.UnauthenticatedSessionStateSchema = zod_1.z
    .object({
    status: zod_1.z.literal('UNAUTHENTICATED'),
})
    .strict();
/**
 * Password-verified platform `ADMIN` awaiting TOTP enrollment/challenge.
 * Grants no platform access until the TOTP step completes (POLICY §8).
 */
exports.MfaPendingSessionStateSchema = zod_1.z
    .object({
    status: zod_1.z.literal('MFA_PENDING'),
    id: id_1.IdSchema,
    userId: id_1.IdSchema,
    email: auth_identity_1.AuthEmailAddressSchema,
    authenticatedAt: date_1.ISODateSchema,
    mfaChallengeExpiresAt: date_1.ISODateSchema,
})
    .strict();
exports.ActiveSessionStateSchema = zod_1.z
    .object({
    status: zod_1.z.literal('ACTIVE'),
    id: id_1.IdSchema,
    actor: auth_identity_1.ActorRefSchema,
    activeWorkspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    authenticatedAt: date_1.ISODateSchema,
    expiresAt: date_1.ISODateSchema,
    lastActivityAt: date_1.ISODateSchema,
})
    .strict();
/**
 * Locked session: protected content is hidden while the current user's
 * actor (identity/email) and session context are retained for unlock.
 */
exports.LockedSessionStateSchema = zod_1.z
    .object({
    status: zod_1.z.literal('LOCKED'),
    id: id_1.IdSchema,
    actor: auth_identity_1.ActorRefSchema,
    activeWorkspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    authenticatedAt: date_1.ISODateSchema,
    expiresAt: date_1.ISODateSchema,
    lastActivityAt: date_1.ISODateSchema,
    lockedAt: date_1.ISODateSchema,
})
    .strict();
exports.ExpiredSessionStateSchema = zod_1.z
    .object({
    status: zod_1.z.literal('EXPIRED'),
    id: id_1.IdSchema,
    userId: id_1.IdSchema,
    email: auth_identity_1.AuthEmailAddressSchema,
    authenticatedAt: date_1.ISODateSchema,
    expiresAt: date_1.ISODateSchema,
})
    .strict();
exports.RevokedSessionStateSchema = zod_1.z
    .object({
    status: zod_1.z.literal('REVOKED'),
    id: id_1.IdSchema,
    userId: id_1.IdSchema,
    email: auth_identity_1.AuthEmailAddressSchema,
    authenticatedAt: date_1.ISODateSchema,
    expiresAt: date_1.ISODateSchema,
})
    .strict();
/** Discriminated session state; `status` drives exhaustive narrowing. */
exports.AuthSessionStateSchema = zod_1.z.discriminatedUnion('status', [
    exports.UnauthenticatedSessionStateSchema,
    exports.MfaPendingSessionStateSchema,
    exports.ActiveSessionStateSchema,
    exports.LockedSessionStateSchema,
    exports.ExpiredSessionStateSchema,
    exports.RevokedSessionStateSchema,
]);
/**
 * Bounded, enumeration-safe authentication error codes (POLICY §6).
 * Deliberately excludes account existence, account status, and which
 * factor failed (no `ACCOUNT_NOT_FOUND`, `WRONG_PASSWORD`, etc.).
 */
exports.AUTH_ERROR_CODES = [
    'INVALID_CREDENTIALS',
    'RATE_LIMITED',
    'SERVICE_UNAVAILABLE',
    'INVALID_OR_EXPIRED_PROOF',
    'SESSION_EXPIRED',
    'SESSION_REVOKED',
];
exports.AuthErrorCodeSchema = zod_1.z.enum(exports.AUTH_ERROR_CODES);
/** Public authentication failure; carries no message or secret material. */
exports.AuthFailureSchema = zod_1.z
    .object({
    code: exports.AuthErrorCodeSchema,
    retryAfterSeconds: zod_1.z.int().nonnegative().optional(),
})
    .strict();
/** Transient email + password sign-in input. Never persist the password. */
exports.EmailPasswordSignInInputSchema = zod_1.z
    .object({
    email: auth_identity_1.AuthEmailAddressSchema,
    password: auth_identity_1.PasswordInputSchema,
})
    .strict();
/**
 * Typed sign-in result. A verified `ADMIN` password alone yields only
 * `MFA_PENDING`; platform access requires the subsequent TOTP outcome.
 */
exports.EmailPasswordSignInResultSchema = zod_1.z.discriminatedUnion('outcome', [
    zod_1.z
        .object({
        outcome: zod_1.z.literal('AUTHENTICATED'),
        session: exports.ActiveSessionStateSchema,
    })
        .strict(),
    zod_1.z
        .object({
        outcome: zod_1.z.literal('MFA_PENDING'),
        session: exports.MfaPendingSessionStateSchema,
    })
        .strict(),
    zod_1.z
        .object({
        outcome: zod_1.z.literal('FAILED'),
        error: exports.AuthFailureSchema,
    })
        .strict(),
]);
/** Transient TOTP code input (exactly six digits). Never persist or log it. */
exports.TotpCodeInputSchema = zod_1.z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'TOTP code must be exactly 6 digits long.');
/** Transient `ADMIN` TOTP challenge input for an `MFA_PENDING` session. */
exports.TotpChallengeInputSchema = zod_1.z
    .object({
    code: exports.TotpCodeInputSchema,
})
    .strict();
/** Typed TOTP challenge result; success establishes the `ACTIVE` session. */
exports.TotpChallengeResultSchema = zod_1.z.discriminatedUnion('outcome', [
    zod_1.z
        .object({
        outcome: zod_1.z.literal('AUTHENTICATED'),
        session: exports.ActiveSessionStateSchema,
    })
        .strict(),
    zod_1.z
        .object({
        outcome: zod_1.z.literal('FAILED'),
        error: exports.AuthFailureSchema,
    })
        .strict(),
]);
/**
 * Transient TOTP enrollment confirmation input. Enrollment must complete
 * before platform `ADMIN` access is granted (POLICY §8).
 */
exports.AdminTotpEnrollmentInputSchema = zod_1.z
    .object({
    code: exports.TotpCodeInputSchema,
})
    .strict();
/**
 * Password-only unlock input for the current locked user: no email field
 * and no separate PIN. Verified online at the trusted identity provider
 * in production. Distinct from the legacy PIN `UnlockSessionInputSchema`.
 */
exports.PasswordUnlockInputSchema = zod_1.z
    .object({
    password: auth_identity_1.PasswordInputSchema,
})
    .strict();
/** Typed unlock result; success restores the retained `ACTIVE` session. */
exports.PasswordUnlockResultSchema = zod_1.z.discriminatedUnion('outcome', [
    zod_1.z
        .object({
        outcome: zod_1.z.literal('UNLOCKED'),
        session: exports.ActiveSessionStateSchema,
    })
        .strict(),
    zod_1.z
        .object({
        outcome: zod_1.z.literal('FAILED'),
        error: exports.AuthFailureSchema,
    })
        .strict(),
]);
/** Manual lock of the caller's current session (identity resolved at the trusted boundary). */
exports.LockSessionInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
})
    .strict();
/** Explicit sign-out; clears identity/email context and protected state. */
exports.SignOutInputSchema = zod_1.z
    .object({
    sessionId: id_1.IdSchema,
})
    .strict();
//# sourceMappingURL=auth-session.js.map