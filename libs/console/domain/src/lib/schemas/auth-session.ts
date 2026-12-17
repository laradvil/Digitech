import { z } from 'zod';

import {
  ActorRefSchema,
  AuthEmailAddressSchema,
  PasswordInputSchema,
} from './auth-identity';
import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

/**
 * Phase 00 provider-neutral session and authentication-challenge schemas.
 *
 * Session schemas are public results/state snapshots only: they carry an
 * opaque session reference, never a bearer token, provider token/claim, or
 * credential. Password and TOTP values appear only in transient inputs.
 */

/** Idle time after which an `ACTIVE` session auto-locks (POLICY §9). */
export const AUTH_SESSION_IDLE_LOCK_MINUTES = 15;
export const AUTH_SESSION_IDLE_LOCK_MS =
  AUTH_SESSION_IDLE_LOCK_MINUTES * 60 * 1000;

/** Absolute session age after which full email + password sign-in is required. */
export const AUTH_SESSION_MAX_AGE_HOURS = 12;
export const AUTH_SESSION_MAX_AGE_MS =
  AUTH_SESSION_MAX_AGE_HOURS * 60 * 60 * 1000;

/** Session lifecycle states (POLICY §5.3). */
export const AUTH_SESSION_STATUSES = [
  'UNAUTHENTICATED',
  'MFA_PENDING',
  'ACTIVE',
  'LOCKED',
  'EXPIRED',
  'REVOKED',
] as const;

export const AuthSessionStatusSchema = z.enum(AUTH_SESSION_STATUSES);
export type AuthSessionStatus = z.infer<typeof AuthSessionStatusSchema>;

export const UnauthenticatedSessionStateSchema = z
  .object({
    status: z.literal('UNAUTHENTICATED'),
  })
  .strict();

export type UnauthenticatedSessionState = z.infer<
  typeof UnauthenticatedSessionStateSchema
>;

/**
 * Password-verified platform `ADMIN` awaiting TOTP enrollment/challenge.
 * Grants no platform access until the TOTP step completes (POLICY §8).
 */
export const MfaPendingSessionStateSchema = z
  .object({
    status: z.literal('MFA_PENDING'),
    id: IdSchema,
    userId: IdSchema,
    email: AuthEmailAddressSchema,
    authenticatedAt: ISODateSchema,
    mfaChallengeExpiresAt: ISODateSchema,
  })
  .strict();

export type MfaPendingSessionState = z.infer<
  typeof MfaPendingSessionStateSchema
>;

export const ActiveSessionStateSchema = z
  .object({
    status: z.literal('ACTIVE'),
    id: IdSchema,
    actor: ActorRefSchema,
    activeWorkspaceId: WorkspaceIdSchema.nullable(),
    authenticatedAt: ISODateSchema,
    expiresAt: ISODateSchema,
    lastActivityAt: ISODateSchema,
  })
  .strict();

export type ActiveSessionState = z.infer<typeof ActiveSessionStateSchema>;

/**
 * Locked session: protected content is hidden while the current user's
 * actor (identity/email) and session context are retained for unlock.
 */
export const LockedSessionStateSchema = z
  .object({
    status: z.literal('LOCKED'),
    id: IdSchema,
    actor: ActorRefSchema,
    activeWorkspaceId: WorkspaceIdSchema.nullable(),
    authenticatedAt: ISODateSchema,
    expiresAt: ISODateSchema,
    lastActivityAt: ISODateSchema,
    lockedAt: ISODateSchema,
  })
  .strict();

export type LockedSessionState = z.infer<typeof LockedSessionStateSchema>;

export const ExpiredSessionStateSchema = z
  .object({
    status: z.literal('EXPIRED'),
    id: IdSchema,
    userId: IdSchema,
    email: AuthEmailAddressSchema,
    authenticatedAt: ISODateSchema,
    expiresAt: ISODateSchema,
  })
  .strict();

export type ExpiredSessionState = z.infer<typeof ExpiredSessionStateSchema>;

export const RevokedSessionStateSchema = z
  .object({
    status: z.literal('REVOKED'),
    id: IdSchema,
    userId: IdSchema,
    email: AuthEmailAddressSchema,
    authenticatedAt: ISODateSchema,
    expiresAt: ISODateSchema,
  })
  .strict();

export type RevokedSessionState = z.infer<typeof RevokedSessionStateSchema>;

/** Discriminated session state; `status` drives exhaustive narrowing. */
export const AuthSessionStateSchema = z.discriminatedUnion('status', [
  UnauthenticatedSessionStateSchema,
  MfaPendingSessionStateSchema,
  ActiveSessionStateSchema,
  LockedSessionStateSchema,
  ExpiredSessionStateSchema,
  RevokedSessionStateSchema,
]);

export type AuthSessionState = z.infer<typeof AuthSessionStateSchema>;

/**
 * Bounded, enumeration-safe authentication error codes (POLICY §6).
 * Deliberately excludes account existence, account status, and which
 * factor failed (no `ACCOUNT_NOT_FOUND`, `WRONG_PASSWORD`, etc.).
 */
export const AUTH_ERROR_CODES = [
  'INVALID_CREDENTIALS',
  'RATE_LIMITED',
  'SERVICE_UNAVAILABLE',
  'INVALID_OR_EXPIRED_PROOF',
  'SESSION_EXPIRED',
  'SESSION_REVOKED',
] as const;

export const AuthErrorCodeSchema = z.enum(AUTH_ERROR_CODES);
export type AuthErrorCode = z.infer<typeof AuthErrorCodeSchema>;

/** Public authentication failure; carries no message or secret material. */
export const AuthFailureSchema = z
  .object({
    code: AuthErrorCodeSchema,
    retryAfterSeconds: z.int().nonnegative().optional(),
  })
  .strict();

export type AuthFailure = z.infer<typeof AuthFailureSchema>;

/** Transient email + password sign-in input. Never persist the password. */
export const EmailPasswordSignInInputSchema = z
  .object({
    email: AuthEmailAddressSchema,
    password: PasswordInputSchema,
  })
  .strict();

export type EmailPasswordSignInInput = z.infer<
  typeof EmailPasswordSignInInputSchema
>;

/**
 * Typed sign-in result. A verified `ADMIN` password alone yields only
 * `MFA_PENDING`; platform access requires the subsequent TOTP outcome.
 */
export const EmailPasswordSignInResultSchema = z.discriminatedUnion(
  'outcome',
  [
    z
      .object({
        outcome: z.literal('AUTHENTICATED'),
        session: ActiveSessionStateSchema,
      })
      .strict(),
    z
      .object({
        outcome: z.literal('MFA_PENDING'),
        session: MfaPendingSessionStateSchema,
      })
      .strict(),
    z
      .object({
        outcome: z.literal('FAILED'),
        error: AuthFailureSchema,
      })
      .strict(),
  ],
);

export type EmailPasswordSignInResult = z.infer<
  typeof EmailPasswordSignInResultSchema
>;

/** Transient TOTP code input (exactly six digits). Never persist or log it. */
export const TotpCodeInputSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'TOTP code must be exactly 6 digits long.');

export type TotpCodeInput = z.infer<typeof TotpCodeInputSchema>;

/** Transient `ADMIN` TOTP challenge input for an `MFA_PENDING` session. */
export const TotpChallengeInputSchema = z
  .object({
    code: TotpCodeInputSchema,
  })
  .strict();

export type TotpChallengeInput = z.infer<typeof TotpChallengeInputSchema>;

/** Typed TOTP challenge result; success establishes the `ACTIVE` session. */
export const TotpChallengeResultSchema = z.discriminatedUnion('outcome', [
  z
    .object({
      outcome: z.literal('AUTHENTICATED'),
      session: ActiveSessionStateSchema,
    })
    .strict(),
  z
    .object({
      outcome: z.literal('FAILED'),
      error: AuthFailureSchema,
    })
    .strict(),
]);

export type TotpChallengeResult = z.infer<typeof TotpChallengeResultSchema>;

/**
 * Transient TOTP enrollment confirmation input. Enrollment must complete
 * before platform `ADMIN` access is granted (POLICY §8).
 */
export const AdminTotpEnrollmentInputSchema = z
  .object({
    code: TotpCodeInputSchema,
  })
  .strict();

export type AdminTotpEnrollmentInput = z.infer<
  typeof AdminTotpEnrollmentInputSchema
>;

/**
 * Password-only unlock input for the current locked user: no email field
 * and no separate PIN. Verified online at the trusted identity provider
 * in production. Distinct from the legacy PIN `UnlockSessionInputSchema`.
 */
export const PasswordUnlockInputSchema = z
  .object({
    password: PasswordInputSchema,
  })
  .strict();

export type PasswordUnlockInput = z.infer<typeof PasswordUnlockInputSchema>;

/** Typed unlock result; success restores the retained `ACTIVE` session. */
export const PasswordUnlockResultSchema = z.discriminatedUnion('outcome', [
  z
    .object({
      outcome: z.literal('UNLOCKED'),
      session: ActiveSessionStateSchema,
    })
    .strict(),
  z
    .object({
      outcome: z.literal('FAILED'),
      error: AuthFailureSchema,
    })
    .strict(),
]);

export type PasswordUnlockResult = z.infer<typeof PasswordUnlockResultSchema>;

/** Manual lock of the caller's current session (identity resolved at the trusted boundary). */
export const LockSessionInputSchema = z
  .object({
    sessionId: IdSchema,
  })
  .strict();

export type LockSessionInput = z.infer<typeof LockSessionInputSchema>;

/** Explicit sign-out; clears identity/email context and protected state. */
export const SignOutInputSchema = z
  .object({
    sessionId: IdSchema,
  })
  .strict();

export type SignOutInput = z.infer<typeof SignOutInputSchema>;
