import {
  AUTH_AUDIT_RETENTION_MIN_DAYS,
  AUTH_INVITATION_TTL_MS,
  AUTH_SESSION_IDLE_LOCK_MS,
  AUTH_SESSION_MAX_AGE_MS,
  type ISODate,
} from './schemas';

/**
 * Phase 00 clock ownership and expiry evaluation (Plan Section B item 9).
 *
 * The trusted server clock is the only authority for expiry decisions:
 * clients never supply `now` as authority, and every timestamp compared
 * here (`authenticatedAt`, `lastActivityAt`, `issuedAt`, audit
 * `serverTimestamp`) is server-generated. Evaluators are pure and
 * deterministic over ISO timestamps: negative ages caused by timestamps
 * slightly ahead of the server clock (within the bounded skew tolerance)
 * clamp to zero instead of extending a session or invitation.
 */

/** Bounded acceptable skew between client/adapter clocks and the server clock. */
export const AUTH_CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000;
export const AUTH_CLOCK_SKEW_TOLERANCE_SECONDS =
  AUTH_CLOCK_SKEW_TOLERANCE_MS / 1000;

function parseIsoMs(timestamp: ISODate): number {
  return Date.parse(timestamp);
}

function clampedAgeMs(since: ISODate, now: ISODate): number {
  const age = parseIsoMs(now) - parseIsoMs(since);
  return Number.isFinite(age) && age > 0 ? age : 0;
}

/**
 * True when two server/client timestamps differ by at most the bounded
 * skew tolerance. Unparseable timestamps never pass.
 */
export function isAuthTimestampWithinSkewTolerance(
  timestamp: ISODate,
  now: ISODate,
  toleranceMs: number = AUTH_CLOCK_SKEW_TOLERANCE_MS,
): boolean {
  const diff = Math.abs(parseIsoMs(now) - parseIsoMs(timestamp));
  return Number.isFinite(diff) && diff <= toleranceMs;
}

/** Adds a duration to an ISO timestamp, returning a canonical ISO string. */
export function addAuthDurationMs(
  timestamp: ISODate,
  durationMs: number,
): ISODate {
  return new Date(parseIsoMs(timestamp) + durationMs).toISOString();
}

export interface AuthIdleLockEvaluation {
  readonly idleMs: number;
  /** True when inactivity reached the 15-minute auto-lock threshold (`>=`). */
  readonly locked: boolean;
}

/** Evaluates the 15-minute idle auto-lock rule for an active session. */
export function evaluateAuthIdleLock(params: {
  readonly lastActivityAt: ISODate;
  readonly now: ISODate;
}): AuthIdleLockEvaluation {
  const idleMs = clampedAgeMs(params.lastActivityAt, params.now);
  return { idleMs, locked: idleMs >= AUTH_SESSION_IDLE_LOCK_MS };
}

export interface AuthSessionAgeEvaluation {
  readonly ageMs: number;
  /** True when age reached the 12-hour maximum session age (`>=`). */
  readonly expired: boolean;
}

/** Evaluates the 12-hour absolute session-age rule (lock/unlock cannot extend it). */
export function evaluateAuthSessionAge(params: {
  readonly authenticatedAt: ISODate;
  readonly now: ISODate;
}): AuthSessionAgeEvaluation {
  const ageMs = clampedAgeMs(params.authenticatedAt, params.now);
  return { ageMs, expired: ageMs >= AUTH_SESSION_MAX_AGE_MS };
}

export interface AuthInvitationExpiryEvaluation {
  readonly ageMs: number;
  /** Server-computed expiry instant (`issuedAt` + TTL when not supplied). */
  readonly expiresAt: ISODate;
  /** True when `now` has reached the expiry instant (`>=`). */
  readonly expired: boolean;
}

/**
 * Evaluates invitation expiry against server timestamps. The effective
 * expiry is the supplied `expiresAt` when present, otherwise
 * `issuedAt + AUTH_INVITATION_TTL_MS` (7 days, POLICY §10).
 */
export function evaluateAuthInvitationExpiry(params: {
  readonly issuedAt: ISODate;
  readonly expiresAt?: ISODate;
  readonly now: ISODate;
}): AuthInvitationExpiryEvaluation {
  const expiresAt =
    params.expiresAt ??
    addAuthDurationMs(params.issuedAt, AUTH_INVITATION_TTL_MS);
  return {
    ageMs: clampedAgeMs(params.issuedAt, params.now),
    expiresAt,
    expired: parseIsoMs(params.now) >= parseIsoMs(expiresAt),
  };
}

/**
 * True when an audit record's `serverTimestamp` is at least the minimum
 * retention period old — the earliest point at which retention/purge
 * handling may consider it. Records remain immutable until then.
 */
export function isAuthAuditRetentionElapsed(params: {
  readonly serverTimestamp: ISODate;
  readonly now: ISODate;
  readonly minimumRetentionDays?: number;
}): boolean {
  const retentionDays =
    params.minimumRetentionDays ?? AUTH_AUDIT_RETENTION_MIN_DAYS;
  const retentionMs = retentionDays * 24 * 60 * 60 * 1000;
  return clampedAgeMs(params.serverTimestamp, params.now) >= retentionMs;
}
