import { describe, expect, it } from 'vitest';

import {
  AUTH_AUDIT_COVERAGE_MAP,
  AUTH_AUDIT_OPERATIONS,
  AUTH_AUDIT_RETENTION_MIN_DAYS,
  AUTH_AUDIT_RETENTION_POLICY,
  AUTH_AUDIT_TRUSTED_WRITER,
  AuthAuditEventSchema,
  RecordAuthAuditInputSchema,
  getAuthAuditCoverage,
  isAuthAuditRequired,
  isSecretBearingAuthAuditKey,
  isSecretLikeAuthAuditValue,
  isTrustedAuthAuditWriter,
  redactAuthAuditMetadata,
  type AuthAuditEvent,
} from './auth-audit';
import { ActorRefSchema } from './auth-identity';

const ISO = '2026-01-01T00:00:00+00:00';

const workspaceActor = ActorRefSchema.parse({
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'owner@example.com',
  workspaceId: 'ws-1',
  workspaceRole: 'OWNER',
});

const globalActor = ActorRefSchema.parse({
  scope: 'GLOBAL',
  userId: 'admin-1',
  email: 'admin@example.com',
  platformRole: 'ADMIN',
});

const eventInput = (
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  id: 'audit-1',
  actor: workspaceActor,
  workspaceId: 'ws-1',
  operation: 'SESSION_REVOKED',
  targetType: 'SESSION',
  targetId: 'session-1',
  serverTimestamp: ISO,
  metadata: { reason: 'logout' },
  ...overrides,
});

const validEvent = (overrides: Record<string, unknown> = {}): AuthAuditEvent =>
  AuthAuditEventSchema.parse(eventInput(overrides));

describe('audit redaction helpers', () => {
  it('flags known secret-bearing keys', () => {
    for (const key of [
      'password',
      'currentPassword',
      'newPassword',
      'token',
      'accessToken',
      'refreshToken',
      'idToken',
      'bearer',
      'authorization',
      'cookie',
      'secret',
      'totpSecret',
      'code',
      'activationCode',
      'pin',
      'hash',
      'passwordHash',
      'verifier',
      'codeHash',
      'salt',
      'refresh_token',
      'access-token',
      'id_token',
      'apiKey',
      'x-api-key',
      'clientSecret',
    ]) {
      expect(isSecretBearingAuthAuditKey(key), key).toBe(true);
    }
  });

  it('flags compound secret keys that carry a secret suffix', () => {
    const keys = [
      'recoveryCode',
      'backupCode',
      'oneTimeCode',
      'mfaCode',
      'otp',
      'privateKey',
      'cookieValue',
      'pinCode',
      'passphrase',
      'signature',
      'sessionKey',
      'encryptionKey',
    ];
    expect(keys.filter((key) => !isSecretBearingAuthAuditKey(key))).toEqual([]);
  });

  it('does not flag benign metadata keys', () => {
    for (const key of [
      'reason',
      'userId',
      'workspaceId',
      'role',
      'targetType',
      'attemptCount',
      'ipAddress',
      'userAgent',
      'locale',
      'requestId',
    ]) {
      expect(isSecretBearingAuthAuditKey(key), key).toBe(false);
    }
  });

  it('flags secret-like values under benign keys', () => {
    const jwt =
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3IplPlIqBj9YyG4';
    for (const value of [
      jwt,
      'Bearer abc123def',
      'password=hunter2',
      'token: abc123',
      'Authorization: Bearer xyz',
      'api_key=abcdef',
      'A_LONG_OPAQUE_TOKEN_WITH_DIGITS_AND_UPPER_CASE_123',
    ]) {
      expect(isSecretLikeAuthAuditValue(value), value).toBe(true);
    }
  });

  it('does not flag ordinary identifiers, labels, or non-strings', () => {
    expect(
      isSecretLikeAuthAuditValue('3f9c1a2e-5b7d-4e8f-9a0b-1c2d3e4f5a6b'),
    ).toBe(false);
    expect(isSecretLikeAuthAuditValue('logged out by user request')).toBe(
      false,
    );
    expect(
      isSecretLikeAuthAuditValue(
        'lowercase-kebab-case-label-that-is-long-enough-to-look-opaque-but-has-no-digits',
      ),
    ).toBe(false);
    expect(isSecretLikeAuthAuditValue('123456')).toBe(false);
    expect(isSecretLikeAuthAuditValue('')).toBe(false);
    expect(isSecretLikeAuthAuditValue('   ')).toBe(false);
    expect(isSecretLikeAuthAuditValue(42)).toBe(false);
    expect(isSecretLikeAuthAuditValue(true)).toBe(false);
    expect(isSecretLikeAuthAuditValue(null)).toBe(false);
  });

  it('drops secret-bearing keys and secret-like values from metadata', () => {
    expect(
      redactAuthAuditMetadata({
        password: 'hunter2',
        reason: 'logout',
        nested: { token: 'abc' },
        items: ['a', 'b'],
      }),
    ).toEqual({ reason: 'logout' });

    expect(
      redactAuthAuditMetadata({
        note: 'Bearer abc123',
        count: 2,
        enabled: true,
        nothing: null,
      }),
    ).toEqual({ count: 2, enabled: true, nothing: null });
  });

  it('drops compound secret-bearing keys in the helper', () => {
    expect(
      redactAuthAuditMetadata({
        recoveryCode: '123456',
        backupCode: 'abcdef',
        reason: 'logout',
      }),
    ).toEqual({ reason: 'logout' });
  });

  it('drops non-scalar values instead of serializing them', () => {
    expect(
      redactAuthAuditMetadata({ nested: { a: 1 }, list: [1, 2], ok: true }),
    ).toEqual({ ok: true });
  });

  it('bounds surviving strings to 500 characters', () => {
    const result = redactAuthAuditMetadata({ reason: 'a'.repeat(600) });
    expect(result?.['reason']).toHaveLength(500);
  });

  it('drops empty and over-long keys', () => {
    const result = redactAuthAuditMetadata({
      '': 'empty',
      ['x'.repeat(121)]: 'too long',
      ['y'.repeat(120)]: 'allowed',
    });
    expect(result).toEqual({ ['y'.repeat(120)]: 'allowed' });
  });

  it('returns null for null/undefined and an empty object when everything is dropped', () => {
    expect(redactAuthAuditMetadata(null)).toBeNull();
    expect(redactAuthAuditMetadata(undefined)).toBeNull();
    expect(
      redactAuthAuditMetadata({ password: 'x', note: 'Bearer y' }),
    ).toEqual({});
  });
});

describe('audit event schema and redaction', () => {
  it('accepts redacted scalar metadata', () => {
    expect(
      validEvent({ metadata: { reason: 'logout', count: 2 } }).metadata,
    ).toEqual({ reason: 'logout', count: 2 });
  });

  it('rejects secret-bearing keys and secret-like values', () => {
    expect(
      AuthAuditEventSchema.safeParse(
        eventInput({ metadata: { password: 'hunter2' } }),
      ).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse(
        eventInput({ metadata: { note: 'Bearer abc123' } }),
      ).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse(
        eventInput({ metadata: { recoveryCode: '123456' } }),
      ).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse(
        eventInput({ metadata: { privateKey: 'abc' } }),
      ).success,
    ).toBe(false);
  });

  it('rejects non-scalar metadata', () => {
    expect(
      AuthAuditEventSchema.safeParse(
        eventInput({ metadata: { nested: { a: 1 } } }),
      ).success,
    ).toBe(false);
  });

  it('requires a workspace actor to be attributed to its own workspace', () => {
    expect(
      AuthAuditEventSchema.safeParse(eventInput({ workspaceId: 'ws-2' }))
        .success,
    ).toBe(false);
  });

  it('requires a workspace target to match the event workspace', () => {
    expect(
      AuthAuditEventSchema.safeParse(
        eventInput({ targetType: 'WORKSPACE', targetId: 'ws-2' }),
      ).success,
    ).toBe(false);
  });

  it('accepts system-generated events with a null actor and workspace', () => {
    expect(
      validEvent({
        actor: null,
        workspaceId: null,
        operation: 'INVITATION_EXPIRED',
        targetType: 'INVITATION',
        targetId: 'invitation-1',
      }),
    ).toBeDefined();
  });

  it('accepts platform ADMIN account events with a null workspace', () => {
    expect(
      validEvent({
        actor: globalActor,
        workspaceId: null,
        operation: 'ACCOUNT_REVOKED',
        targetType: 'ACCOUNT',
        targetId: 'user-2',
      }),
    ).toBeDefined();
  });

  it('record input omits server-assigned fields but still enforces redaction', () => {
    const input = RecordAuthAuditInputSchema.parse({
      actor: workspaceActor,
      workspaceId: 'ws-1',
      operation: 'SESSION_REVOKED',
      targetType: 'SESSION',
      targetId: 'session-1',
      metadata: { reason: 'logout' },
    });
    expect(input.metadata).toEqual({ reason: 'logout' });

    expect(
      RecordAuthAuditInputSchema.safeParse({
        actor: workspaceActor,
        workspaceId: 'ws-1',
        operation: 'SESSION_REVOKED',
        targetType: 'SESSION',
        targetId: 'session-1',
        metadata: { recoveryCode: '123456' },
      }).success,
    ).toBe(false);
  });
});

describe('audit coverage and trusted-write policy', () => {
  it('covers every operation exactly once and requires audit', () => {
    expect(Object.keys(AUTH_AUDIT_COVERAGE_MAP)).toHaveLength(
      AUTH_AUDIT_OPERATIONS.length,
    );
    for (const operation of AUTH_AUDIT_OPERATIONS) {
      expect(AUTH_AUDIT_COVERAGE_MAP[operation].operation).toBe(operation);
      expect(AUTH_AUDIT_COVERAGE_MAP[operation].auditRequired).toBe(true);
      expect(getAuthAuditCoverage(operation)).toBe(
        AUTH_AUDIT_COVERAGE_MAP[operation],
      );
      expect(isAuthAuditRequired(operation)).toBe(true);
    }
  });

  it('restricts audit writes to the trusted boundary', () => {
    expect(AUTH_AUDIT_TRUSTED_WRITER).toBe('TRUSTED_BOUNDARY');
    expect(isTrustedAuthAuditWriter('TRUSTED_BOUNDARY')).toBe(true);
    expect(isTrustedAuthAuditWriter('CLIENT')).toBe(false);
    expect(isTrustedAuthAuditWriter('')).toBe(false);
  });

  it('encodes the retention policy and deleted-identity reference', () => {
    expect(AUTH_AUDIT_RETENTION_MIN_DAYS).toBe(365);
    expect(AUTH_AUDIT_RETENTION_POLICY.minimumRetentionDays).toBe(365);
    expect(AUTH_AUDIT_RETENTION_POLICY.serverTimestampImmutable).toBe(true);
    expect(AUTH_AUDIT_RETENTION_POLICY.deletedIdentityReference).toBe(
      'RETAIN_REFERENCE_WITHOUT_CREDENTIALS',
    );
  });
});
