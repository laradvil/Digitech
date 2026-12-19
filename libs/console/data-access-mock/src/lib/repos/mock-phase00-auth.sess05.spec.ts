import { describe, expect, it } from 'vitest';

import { MOCK_PHASE00_OWNER_CREDENTIAL } from '../seeds/phase00-auth';
import { MockPhase00AuthRepo } from './mock-phase00-auth.repo';

const FIXED_NOW = '2026-06-01T12:00:00.000Z';

describe('SESS-05 changePassword session revocation', () => {
  it('revokes other sessions on password change and keeps the current session valid', async () => {
    const repo = new MockPhase00AuthRepo({ now: () => FIXED_NOW });

    const first = await repo.signIn({
      email: MOCK_PHASE00_OWNER_CREDENTIAL.email,
      password: MOCK_PHASE00_OWNER_CREDENTIAL.password,
    });
    const second = await repo.signIn({
      email: MOCK_PHASE00_OWNER_CREDENTIAL.email,
      password: MOCK_PHASE00_OWNER_CREDENTIAL.password,
    });
    if (first.outcome !== 'AUTHENTICATED' || second.outcome !== 'AUTHENTICATED') {
      throw new Error('expected authenticated sessions');
    }
    expect(second.session.id).not.toBe(first.session.id);

    const result = await repo.changePassword({
      currentPassword: MOCK_PHASE00_OWNER_CREDENTIAL.password,
      newPassword: 'brand-new-password-123',
      idempotencyKey: 'sess05-idempotency-key',
    });
    expect(result.outcome).toBe('SUCCEEDED');

    const other = await repo.refreshSession({
      sessionId: first.session.id,
      idempotencyKey: 'sess05-refresh-other',
    });
    expect(other.outcome).toBe('FAILED');
    if (other.outcome === 'FAILED') {
      expect(other.error.code).toBe('SESSION_REVOKED');
    }

    const current = await repo.refreshSession({
      sessionId: second.session.id,
      idempotencyKey: 'sess05-refresh-current',
    });
    expect(current.outcome).toBe('SUCCEEDED');
  });
});