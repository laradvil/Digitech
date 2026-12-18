import { describe, expect, it } from 'vitest';

import {
  AUTH_CLOCK_SKEW_TOLERANCE_MS,
  addAuthDurationMs,
  evaluateAuthIdleLock,
  evaluateAuthInvitationExpiry,
  evaluateAuthSessionAge,
  isAuthAuditRetentionElapsed,
  isAuthTimestampWithinSkewTolerance,
} from './auth-clock';
import {
  AUTH_AUDIT_RETENTION_MIN_DAYS,
  AUTH_INVITATION_TTL_MS,
  AUTH_SESSION_IDLE_LOCK_MS,
  AUTH_SESSION_MAX_AGE_MS,
  ISODateSchema,
  type ISODate,
} from './schemas';

const BASE = '2026-01-01T00:00:00+00:00';

const at = (seconds: number): ISODate =>
  new Date(Date.parse(BASE) + seconds * 1000)
    .toISOString()
    .replace('Z', '+00:00') as ISODate;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('auth clock constants', () => {
  it('uses the approved Phase 00 durations and bounded skew', () => {
    expect(AUTH_SESSION_IDLE_LOCK_MS).toBe(15 * MINUTE);
    expect(AUTH_SESSION_MAX_AGE_MS).toBe(12 * HOUR);
    expect(AUTH_INVITATION_TTL_MS).toBe(7 * DAY);
    expect(AUTH_CLOCK_SKEW_TOLERANCE_MS).toBe(5 * MINUTE);
    expect(AUTH_AUDIT_RETENTION_MIN_DAYS).toBe(365);
  });
});

describe('evaluateAuthIdleLock', () => {
  it('locks at exactly 15 minutes of inactivity', () => {
    expect(
      evaluateAuthIdleLock({ lastActivityAt: at(-15 * 60), now: at(0) }),
    ).toEqual({ idleMs: 15 * MINUTE, locked: true });
  });

  it('does not lock just below the threshold', () => {
    const result = evaluateAuthIdleLock({
      lastActivityAt: at(-(15 * 60 - 1)),
      now: at(0),
    });
    expect(result.idleMs).toBe(15 * MINUTE - 1000);
    expect(result.locked).toBe(false);
  });

  it('clamps negative ages from skewed future timestamps to zero', () => {
    expect(
      evaluateAuthIdleLock({ lastActivityAt: at(60), now: at(0) }),
    ).toEqual({ idleMs: 0, locked: false });
  });
});

describe('evaluateAuthSessionAge', () => {
  it('expires at exactly 12 hours of absolute age', () => {
    expect(
      evaluateAuthSessionAge({
        authenticatedAt: at(-12 * 60 * 60),
        now: at(0),
      }),
    ).toEqual({ ageMs: 12 * HOUR, expired: true });
  });

  it('does not expire just below the threshold', () => {
    const result = evaluateAuthSessionAge({
      authenticatedAt: at(-(12 * 60 * 60 - 1)),
      now: at(0),
    });
    expect(result.ageMs).toBe(12 * HOUR - 1000);
    expect(result.expired).toBe(false);
  });

  it('clamps negative ages and never extends a session', () => {
    expect(
      evaluateAuthSessionAge({ authenticatedAt: at(60), now: at(0) }),
    ).toEqual({ ageMs: 0, expired: false });
  });
});

describe('evaluateAuthInvitationExpiry', () => {
  it('uses the 7-day TTL when no expiry is supplied and is inclusive', () => {
    const issuedAt = at(-7 * 24 * 60 * 60);
    const result = evaluateAuthInvitationExpiry({
      issuedAt,
      now: at(0),
    });

    expect(result.ageMs).toBe(7 * DAY);
    expect(Date.parse(result.expiresAt)).toBe(
      Date.parse(issuedAt) + AUTH_INVITATION_TTL_MS,
    );
    expect(ISODateSchema.safeParse(result.expiresAt).success).toBe(true);
    expect(result.expired).toBe(true);
  });

  it('does not expire just before the effective expiry', () => {
    const result = evaluateAuthInvitationExpiry({
      issuedAt: at(-(7 * 24 * 60 * 60 - 1)),
      now: at(0),
    });
    expect(result.expired).toBe(false);
  });

  it('honours an explicit expiresAt over the TTL', () => {
    const result = evaluateAuthInvitationExpiry({
      issuedAt: at(-3600),
      expiresAt: at(-60),
      now: at(0),
    });
    expect(result.ageMs).toBe(3600 * 1000);
    expect(Date.parse(result.expiresAt)).toBe(Date.parse(at(-60)));
    expect(result.expired).toBe(true);
  });

  it('is not expired before an explicit future expiry', () => {
    expect(
      evaluateAuthInvitationExpiry({
        issuedAt: at(-3600),
        expiresAt: at(60),
        now: at(0),
      }).expired,
    ).toBe(false);
  });
});

describe('skew tolerance', () => {
  it('accepts differences up to the 5-minute tolerance inclusive', () => {
    expect(isAuthTimestampWithinSkewTolerance(at(0), at(0))).toBe(true);
    expect(isAuthTimestampWithinSkewTolerance(at(-300), at(0))).toBe(true);
    expect(isAuthTimestampWithinSkewTolerance(at(300), at(0))).toBe(true);
    expect(isAuthTimestampWithinSkewTolerance(at(-301), at(0))).toBe(false);
    expect(isAuthTimestampWithinSkewTolerance(at(301), at(0))).toBe(false);
  });

  it('supports a custom tolerance and rejects unparseable timestamps', () => {
    expect(
      isAuthTimestampWithinSkewTolerance(at(-10), at(0), 10 * MINUTE),
    ).toBe(true);
    expect(
      isAuthTimestampWithinSkewTolerance(
        at(-(10 * 60 + 1)),
        at(0),
        10 * MINUTE,
      ),
    ).toBe(false);
    expect(
      isAuthTimestampWithinSkewTolerance('not-a-date' as ISODate, at(0)),
    ).toBe(false);
  });
});

describe('addAuthDurationMs', () => {
  it('adds a duration and returns a schema-valid ISO timestamp', () => {
    const result = addAuthDurationMs(at(0), 90 * 1000);
    expect(Date.parse(result)).toBe(Date.parse(at(0)) + 90 * 1000);
    expect(ISODateSchema.safeParse(result).success).toBe(true);
  });
});

describe('isAuthAuditRetentionElapsed', () => {
  it('becomes eligible at exactly the 365-day minimum', () => {
    expect(
      isAuthAuditRetentionElapsed({
        serverTimestamp: at(-365 * 24 * 60 * 60),
        now: at(0),
      }),
    ).toBe(true);
    expect(
      isAuthAuditRetentionElapsed({
        serverTimestamp: at(-(365 * 24 * 60 * 60 - 1)),
        now: at(0),
      }),
    ).toBe(false);
  });

  it('supports a custom minimum and clamps future timestamps', () => {
    expect(
      isAuthAuditRetentionElapsed({
        serverTimestamp: at(-24 * 60 * 60),
        now: at(0),
        minimumRetentionDays: 1,
      }),
    ).toBe(true);
    expect(
      isAuthAuditRetentionElapsed({
        serverTimestamp: at(-(24 * 60 * 60 - 1)),
        now: at(0),
        minimumRetentionDays: 1,
      }),
    ).toBe(false);
    expect(
      isAuthAuditRetentionElapsed({ serverTimestamp: at(60), now: at(0) }),
    ).toBe(false);
  });
});
