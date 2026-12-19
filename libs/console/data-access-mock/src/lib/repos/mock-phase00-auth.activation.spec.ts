import { describe, expect, it } from 'vitest';

import {
  MOCK_PHASE00_ADMIN_CREDENTIAL,
  MOCK_PHASE00_TOTP_CODE,
  MOCK_PHASE00_WORKSPACE_PENDING,
} from '../seeds/phase00-auth';
import { MockPhase00AuthRepo } from './mock-phase00-auth.repo';

const FIXED_NOW = '2026-06-01T12:00:00.000Z';

function createRepo(): MockPhase00AuthRepo {
  return new MockPhase00AuthRepo({ now: () => FIXED_NOW });
}

function ok<T>(result: { outcome: string; value?: T }): T {
  if (result.outcome !== 'SUCCEEDED') {
    throw new Error(`expected SUCCEEDED, got ${result.outcome}`);
  }
  return result.value as T;
}

async function authenticatedAdmin(repo: MockPhase00AuthRepo) {
  const pending = await repo.signIn({
    email: MOCK_PHASE00_ADMIN_CREDENTIAL.email,
    password: MOCK_PHASE00_ADMIN_CREDENTIAL.password,
  });
  if (pending.outcome !== 'MFA_PENDING') {
    throw new Error(`expected MFA_PENDING admin, got ${pending.outcome}`);
  }
  const verified = await repo.verifyTotpChallenge({
    sessionId: pending.session.id,
    code: MOCK_PHASE00_ADMIN_CREDENTIAL.totpCode,
  });
  if (verified.outcome !== 'AUTHENTICATED') {
    throw new Error(`expected authenticated admin, got ${verified.outcome}`);
  }
  return verified.session;
}

describe('activation: INITIAL_WORKSPACE_OWNER', () => {
  it('activates the pending workspace and returns an OWNER session when the invitation is consumed', async () => {
    const repo = createRepo();
    await authenticatedAdmin(repo);

    const invitedEmail = 'new-owner@phase00.example.test';
    const issued = ok(
      await repo.issueInvitation({
        email: invitedEmail,
        workspaceId: MOCK_PHASE00_WORKSPACE_PENDING,
        purpose: 'INITIAL_WORKSPACE_OWNER',
        invitedRole: 'OWNER',
        idempotencyKey: 'activation-owner-issue',
      }),
    );
    const token = repo.mockInvitationTokenFor(issued.id);
    expect(token).toBeTruthy();
    if (!token) throw new Error('missing invitation token');

    const consumed = ok(
      await repo.consumeInvitation({
        invitationToken: token,
        email: invitedEmail,
        password: 'new-owner-password',
        idempotencyKey: 'activation-owner-consume',
      }),
    );
    expect(consumed.status).toBe('ACTIVE');
    if (consumed.status !== 'ACTIVE') throw new Error('expected ACTIVE session');
    expect(consumed.actor.scope).toBe('WORKSPACE');
    if (consumed.actor.scope !== 'WORKSPACE') {
      throw new Error('expected workspace actor');
    }
    expect(consumed.actor.workspaceRole).toBe('OWNER');

    // The workspace is ACTIVE now, so a member invitation is no longer
    // blocked by the PENDING guard - indirect proof of workspace activation.
    const member = await repo.issueInvitation({
      email: 'member-after-activation@phase00.example.test',
      workspaceId: MOCK_PHASE00_WORKSPACE_PENDING,
      purpose: 'WORKSPACE_MEMBER',
      invitedRole: 'CASHIER',
      idempotencyKey: 'activation-member-after',
    });
    expect(member.outcome).toBe('SUCCEEDED');
  });
});