"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AUTH_CLOCK_SKEW_TOLERANCE_SECONDS = exports.AUTH_CLOCK_SKEW_TOLERANCE_MS = void 0;
exports.isAuthTimestampWithinSkewTolerance = isAuthTimestampWithinSkewTolerance;
exports.addAuthDurationMs = addAuthDurationMs;
exports.evaluateAuthIdleLock = evaluateAuthIdleLock;
exports.evaluateAuthSessionAge = evaluateAuthSessionAge;
exports.evaluateAuthInvitationExpiry = evaluateAuthInvitationExpiry;
exports.isAuthAuditRetentionElapsed = isAuthAuditRetentionElapsed;
const schemas_1 = require("./schemas");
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
exports.AUTH_CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000;
exports.AUTH_CLOCK_SKEW_TOLERANCE_SECONDS = exports.AUTH_CLOCK_SKEW_TOLERANCE_MS / 1000;
function parseIsoMs(timestamp) {
    return Date.parse(timestamp);
}
function clampedAgeMs(since, now) {
    const age = parseIsoMs(now) - parseIsoMs(since);
    return Number.isFinite(age) && age > 0 ? age : 0;
}
/**
 * True when two server/client timestamps differ by at most the bounded
 * skew tolerance. Unparseable timestamps never pass.
 */
function isAuthTimestampWithinSkewTolerance(timestamp, now, toleranceMs = exports.AUTH_CLOCK_SKEW_TOLERANCE_MS) {
    const diff = Math.abs(parseIsoMs(now) - parseIsoMs(timestamp));
    return Number.isFinite(diff) && diff <= toleranceMs;
}
/** Adds a duration to an ISO timestamp, returning a canonical ISO string. */
function addAuthDurationMs(timestamp, durationMs) {
    return new Date(parseIsoMs(timestamp) + durationMs).toISOString();
}
/** Evaluates the 15-minute idle auto-lock rule for an active session. */
function evaluateAuthIdleLock(params) {
    const idleMs = clampedAgeMs(params.lastActivityAt, params.now);
    return { idleMs, locked: idleMs >= schemas_1.AUTH_SESSION_IDLE_LOCK_MS };
}
/** Evaluates the 12-hour absolute session-age rule (lock/unlock cannot extend it). */
function evaluateAuthSessionAge(params) {
    const ageMs = clampedAgeMs(params.authenticatedAt, params.now);
    return { ageMs, expired: ageMs >= schemas_1.AUTH_SESSION_MAX_AGE_MS };
}
/**
 * Evaluates invitation expiry against server timestamps. The effective
 * expiry is the supplied `expiresAt` when present, otherwise
 * `issuedAt + AUTH_INVITATION_TTL_MS` (7 days, POLICY §10).
 */
function evaluateAuthInvitationExpiry(params) {
    const expiresAt = params.expiresAt ??
        addAuthDurationMs(params.issuedAt, schemas_1.AUTH_INVITATION_TTL_MS);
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
function isAuthAuditRetentionElapsed(params) {
    const retentionDays = params.minimumRetentionDays ?? schemas_1.AUTH_AUDIT_RETENTION_MIN_DAYS;
    const retentionMs = retentionDays * 24 * 60 * 60 * 1000;
    return clampedAgeMs(params.serverTimestamp, params.now) >= retentionMs;
}
//# sourceMappingURL=auth-clock.js.map