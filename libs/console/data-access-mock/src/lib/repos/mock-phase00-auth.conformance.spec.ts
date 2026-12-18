import {
  redactAuthAuditMetadata,
  type ActiveSessionState,
  type AuthOperationErrorCode,
  type AuthOperationResult,
  type EmailPasswordSignInResult,
  type MfaPendingSessionState,
} from '@console/domain';
import { describe, expect, it } from 'vitest';

import {
  createMockPhase00AuthSeed,
  MOCK_PHASE00_ADMIN_CREDENTIAL,
  MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL,
  MOCK_PHASE00_CASHIER_CREDENTIAL,
  MOCK_PHASE00_EXPIRED_INVITATION_TOKEN,
  MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL,
  MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL,
  MOCK_PHASE00_INACTIVE_CREDENTIALS,
  MOCK_PHASE00_INACTIVE_PASSWORD,
  MOCK_PHASE00_OWNER_CREDENTIAL,
  MOCK_PHASE00_PENDING_CASHIER_CREDENTIAL,
  MOCK_PHASE00_PENDING_OWNER_CREDENTIAL,
  MOCK_PHASE00_SEED_INVITATION,
  MOCK_PHASE00_TOTP_CODE,
  MOCK_PHASE00_WORKSPACE_DEFAULT,
  MOCK_PHASE00_WORKSPACE_HARBOR,
  MOCK_PHASE00_WORKSPACE_PENDING,
} from '../seeds/phase00-auth';
import { MockPhase00AuthRepo } from './mock-phase00-auth.repo';

const FIXED_NOW = '2026-06-01T12:00:00.000Z';
const DEFAULT_WORKSPACE = MOCK_PHASE00_WORKSPACE_DEFAULT;
const HARBOR_WORKSPACE = MOCK_PHASE00_WORKSPACE_HARBOR;
const PENDING_WORKSPACE = MOCK_PHASE00_WORKSPACE_PENDING;

function createRepo(): MockPhase00AuthRepo {
  return new MockPhase00AuthRepo({ now: () => FIXED_NOW });
}

function signIn(
  repo: MockPhase00AuthRepo,
  email: string,
  password: string,
): Promise<EmailPasswordSignInResult> {
  return repo.signIn({ email, password });
}

function authenticated(result: EmailPasswordSignInResult): ActiveSessionState {
  if (result.outcome !== 'AUTHENTICATED') {
    throw new Error(`expected AUTHENTICATED, got ${result.outcome}`);
  }
  return result.session;
}

function mfaPending(result: EmailPasswordSignInResult): MfaPendingSessionState {
  if (result.outcome !== 'MFA_PENDING') {
    throw new Error(`expected MFA_PENDING, got ${result.outcome}`);
  }
  return result.session;
}

async function authenticatedAdmin(
  repo: MockPhase00AuthRepo,
): Promise<ActiveSessionState> {
  const pending = mfaPending(
    await signIn(
      repo,
      MOCK_PHASE00_ADMIN_CREDENTIAL.email,
      MOCK_PHASE00_ADMIN_CREDENTIAL.password,
    ),
  );
  const verified = await repo.verifyTotpChallenge({
    sessionId: pending.id,
    code: MOCK_PHASE00_ADMIN_CREDENTIAL.totpCode,
  });
  if (verified.outcome !== 'AUTHENTICATED') {
    throw new Error(`expected authenticated admin, got ${verified.outcome}`);
  }
  return verified.session;
}

function ok<T>(result: AuthOperationResult<T>): T {
  if (result.outcome !== 'SUCCEEDED') {
    throw new Error(`expected SUCCEEDED, got ${result.error.code}`);
  }
  return result.value;
}

function failedWith(
  result: AuthOperationResult<unknown>,
  code: AuthOperationErrorCode,
): void {
  expect(result.outcome).toBe('FAILED');
  if (result.outcome === 'FAILED') {
    expect(result.error.code).toBe(code);
  }
}

function failedSignInWith(
  result: EmailPasswordSignInResult,
  code: AuthOperationErrorCode,
): void {
  expect(result.outcome).toBe('FAILED');
  if (result.outcome === 'FAILED') {
    expect(result.error.code).toBe(code);
  }
}

function expectMembership(
  memberships: readonly { id: string; userId: string; workspaceId: string }[],
  userId: string,
  workspaceId: string,
) {
  const membership = memberships.find(
    (entry) => entry.userId === userId && entry.workspaceId === workspaceId,
  );
  if (!membership) {
    throw new Error(`missing membership for ${userId} in ${workspaceId}`);
  }
  return membership;
}

describe('Phase 00 mock auth adapter conformance', () => {
  describe('authentication, enumeration, and rate limiting', () => {
    it('AUTH-01: owner signs in with an ACTIVE workspace session', async () => {
      const repo = createRepo();
      const session = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_OWNER_CREDENTIAL.email,
          MOCK_PHASE00_OWNER_CREDENTIAL.password,
        ),
      );

      expect(session.status).toBe('ACTIVE');
      expect(session.actor.scope).toBe('WORKSPACE');
      if (session.actor.scope === 'WORKSPACE') {
        expect(session.actor.workspaceId).toBe(DEFAULT_WORKSPACE);
        expect(session.actor.workspaceRole).toBe('OWNER');
      }
      expect(session.activeWorkspaceId).toBe(DEFAULT_WORKSPACE);
    });

    it('AUTH-02: unknown, wrong-password, and inactive accounts all return INVALID_CREDENTIALS', async () => {
      const repo = createRepo();
      const attempts: readonly [string, string][] = [
        ['nobody@phase00.example.test', 'whatever1'],
        [MOCK_PHASE00_OWNER_CREDENTIAL.email, 'wrong-password'],
        [
          MOCK_PHASE00_INACTIVE_CREDENTIALS.pendingActivation.email,
          MOCK_PHASE00_INACTIVE_PASSWORD,
        ],
        [
          MOCK_PHASE00_INACTIVE_CREDENTIALS.suspended.email,
          MOCK_PHASE00_INACTIVE_PASSWORD,
        ],
        [
          MOCK_PHASE00_INACTIVE_CREDENTIALS.revoked.email,
          MOCK_PHASE00_INACTIVE_PASSWORD,
        ],
        [
          MOCK_PHASE00_INACTIVE_CREDENTIALS.disabled.email,
          MOCK_PHASE00_INACTIVE_PASSWORD,
        ],
      ];

      for (const [email, password] of attempts) {
        const result = await signIn(repo, email, password);
        expect(result.outcome).toBe('FAILED');
        if (result.outcome === 'FAILED') {
          expect(result.error.code).toBe('INVALID_CREDENTIALS');
        }
      }
    });

    it('AUTH-03: fifth failed sign-in rate limits and rejects valid credentials during cooldown', async () => {
      const repo = createRepo();

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const result = await signIn(
          repo,
          MOCK_PHASE00_OWNER_CREDENTIAL.email,
          'wrong-password',
        );
        expect(result.outcome).toBe('FAILED');
        if (result.outcome === 'FAILED') {
          expect(result.error.code).toBe('INVALID_CREDENTIALS');
        }
      }

      const fifth = await signIn(
        repo,
        MOCK_PHASE00_OWNER_CREDENTIAL.email,
        'wrong-password',
      );
      expect(fifth.outcome).toBe('FAILED');
      if (fifth.outcome === 'FAILED') {
        expect(fifth.error.code).toBe('RATE_LIMITED');
        expect(fifth.error.retryAfterSeconds).toBe(60);
      }

      const duringCooldown = await signIn(
        repo,
        MOCK_PHASE00_OWNER_CREDENTIAL.email,
        MOCK_PHASE00_OWNER_CREDENTIAL.password,
      );
      expect(duringCooldown.outcome).toBe('FAILED');
      if (duringCooldown.outcome === 'FAILED') {
        expect(duringCooldown.error.code).toBe('RATE_LIMITED');
      }
    });

    it('AUTH-04: enrolled platform admin reaches MFA_PENDING then ACTIVE after TOTP', async () => {
      const repo = createRepo();
      const pending = mfaPending(
        await signIn(
          repo,
          MOCK_PHASE00_ADMIN_CREDENTIAL.email,
          MOCK_PHASE00_ADMIN_CREDENTIAL.password,
        ),
      );
      expect(pending.userId).toBe(MOCK_PHASE00_ADMIN_CREDENTIAL.userId);
      expect(pending.status).toBe('MFA_PENDING');

      const verified = await repo.verifyTotpChallenge({
        sessionId: pending.id,
        code: MOCK_PHASE00_ADMIN_CREDENTIAL.totpCode,
      });
      expect(verified.outcome).toBe('AUTHENTICATED');
      if (verified.outcome === 'AUTHENTICATED') {
        expect(verified.session.actor.scope).toBe('GLOBAL');
        if (verified.session.actor.scope !== 'GLOBAL') {
          throw new Error('expected GLOBAL admin actor');
        }
        expect(verified.session.actor.platformRole).toBe('ADMIN');
      }
    });

    it('AUTH-05: wrong TOTP keeps MFA_PENDING; the fifth failure revokes and rate limits', async () => {
      const repo = createRepo();
      const pending = await signIn(
        repo,
        MOCK_PHASE00_ADMIN_CREDENTIAL.email,
        MOCK_PHASE00_ADMIN_CREDENTIAL.password,
      );
      expect(pending.outcome).toBe('MFA_PENDING');
      if (pending.outcome !== 'MFA_PENDING') {
        throw new Error('expected MFA_PENDING session');
      }

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const result = await repo.verifyTotpChallenge({
          sessionId: pending.session.id,
          code: '000000',
        });
        expect(result.outcome).toBe('FAILED');
        if (result.outcome === 'FAILED') {
          expect(result.error.code).toBe('INVALID_OR_EXPIRED_PROOF');
        }
      }

      const fifth = await repo.verifyTotpChallenge({
        sessionId: pending.session.id,
        code: '000000',
      });
      expect(fifth.outcome).toBe('FAILED');
      if (fifth.outcome === 'FAILED') {
        expect(fifth.error.code).toBe('RATE_LIMITED');
        expect(fifth.error.retryAfterSeconds).toBe(60);
      }

      expect(
        ok(await repo.readSession({ sessionId: pending.session.id })).status,
      ).toBe('REVOKED');
    });

    it('AUTH-06: unenrolled admin cannot reach ACTIVE until TOTP enrollment completes', async () => {
      const repo = createRepo();
      const pending = mfaPending(
        await signIn(
          repo,
          MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.email,
          MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.password,
        ),
      );

      const beforeEnrollment = await repo.verifyTotpChallenge({
        sessionId: pending.id,
        code: MOCK_PHASE00_TOTP_CODE,
      });
      expect(beforeEnrollment.outcome).toBe('FAILED');
      if (beforeEnrollment.outcome === 'FAILED') {
        expect(beforeEnrollment.error.code).toBe('INVALID_OR_EXPIRED_PROOF');
      }

      const enrolled = ok(
        await repo.enrollTotp({
          sessionId: pending.id,
          code: MOCK_PHASE00_TOTP_CODE,
          idempotencyKey: 'auth-06-enroll',
        }),
      );
      expect(enrolled.status).toBe('ENROLLED');

      const afterEnrollment = await repo.verifyTotpChallenge({
        sessionId: pending.id,
        code: MOCK_PHASE00_TOTP_CODE,
      });
      expect(afterEnrollment.outcome).toBe('AUTHENTICATED');
    });

    it('AUTH-07: short passwords are rejected while 6+ lowercase-only passwords work', async () => {
      const repo = createRepo();

      await expect(
        repo.signIn({
          email: MOCK_PHASE00_OWNER_CREDENTIAL.email,
          password: 'short',
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION' });

      const session = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_OWNER_CREDENTIAL.email,
          MOCK_PHASE00_OWNER_CREDENTIAL.password,
        ),
      );

      ok(
        await repo.changePassword({
          currentPassword: MOCK_PHASE00_OWNER_CREDENTIAL.password,
          newPassword: 'abcdef',
          idempotencyKey: 'auth-07-change',
        }),
      );

      await repo.signOut({
        sessionId: session.id,
        idempotencyKey: 'auth-07-signout',
      });

      const again = await signIn(
        repo,
        MOCK_PHASE00_OWNER_CREDENTIAL.email,
        'abcdef',
      );
      expect(again.outcome).toBe('AUTHENTICATED');
    });
  });

  describe('session lock, unlock, expiry, and revocation', () => {
    it('SESS-01: manual lock and 15m idle lock retain actor/email context', async () => {
      const repo = createRepo();
      const cashier = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );

      const locked = ok(
        await repo.lockSession({
          sessionId: cashier.id,
          idempotencyKey: 'sess-01-lock',
        }),
      );
      expect(locked.status).toBe('LOCKED');
      expect(locked.actor.userId).toBe(MOCK_PHASE00_CASHIER_CREDENTIAL.userId);
      expect(locked.actor.email).toBe(MOCK_PHASE00_CASHIER_CREDENTIAL.email);

      const idleRepo = createRepo();
      const idleSession = authenticated(
        await signIn(
          idleRepo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );
      idleRepo.advanceMockTimeByMs(15 * 60 * 1000);

      const idleLocked = ok(
        await idleRepo.readSession({ sessionId: idleSession.id }),
      );
      expect(idleLocked.status).toBe('LOCKED');
      expect(idleLocked.status).toBe('LOCKED');
      if (idleLocked.status !== 'LOCKED') {
        throw new Error('expected idle LOCKED session');
      }
      expect(idleLocked.actor.userId).toBe(
        MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
      );
    });

    it('SESS-02: online password unlock reactivates the locked session', async () => {
      const repo = createRepo();
      const cashier = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );
      ok(
        await repo.lockSession({
          sessionId: cashier.id,
          idempotencyKey: 'sess-02-lock',
        }),
      );

      const unlocked = await repo.unlockPassword({
        sessionId: cashier.id,
        password: MOCK_PHASE00_CASHIER_CREDENTIAL.password,
      });
      expect(unlocked.outcome).toBe('UNLOCKED');
      if (unlocked.outcome === 'UNLOCKED') {
        expect(unlocked.session.status).toBe('ACTIVE');
        expect(unlocked.session.id).toBe(cashier.id);
      }
    });

    it('SESS-03: four wrong unlocks stay LOCKED; the fifth revokes the session', async () => {
      const repo = createRepo();
      const cashier = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );
      ok(
        await repo.lockSession({
          sessionId: cashier.id,
          idempotencyKey: 'sess-03-lock',
        }),
      );

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const result = await repo.unlockPassword({
          sessionId: cashier.id,
          password: 'wrong-password',
        });
        expect(result.outcome).toBe('FAILED');
        if (result.outcome === 'FAILED') {
          expect(result.error.code).toBe('INVALID_CREDENTIALS');
        }
      }

      const fifth = await repo.unlockPassword({
        sessionId: cashier.id,
        password: 'wrong-password',
      });
      expect(fifth.outcome).toBe('FAILED');
      if (fifth.outcome === 'FAILED') {
        expect(fifth.error.code).toBe('INVALID_CREDENTIALS');
      }

      expect(ok(await repo.readSession({ sessionId: cashier.id })).status).toBe(
        'REVOKED',
      );

      const refresh = await repo.refreshSession({
        sessionId: cashier.id,
        idempotencyKey: 'sess-03-refresh',
      });
      failedWith(refresh, 'SESSION_REVOKED');
    });

    it('SESS-04: 12h expiry denies unlock and refresh with SESSION_EXPIRED', async () => {
      const repo = createRepo();
      const owner = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_OWNER_CREDENTIAL.email,
          MOCK_PHASE00_OWNER_CREDENTIAL.password,
        ),
      );
      repo.advanceMockTimeByMs(12 * 60 * 60 * 1000);

      const refreshed = await repo.refreshSession({
        sessionId: owner.id,
        idempotencyKey: 'sess-04-refresh',
      });
      failedWith(refreshed, 'SESSION_EXPIRED');
      expect(ok(await repo.readSession({ sessionId: owner.id })).status).toBe(
        'EXPIRED',
      );

      const idleRepo = createRepo();
      const cashier = authenticated(
        await signIn(
          idleRepo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );
      ok(
        await idleRepo.lockSession({
          sessionId: cashier.id,
          idempotencyKey: 'sess-04-lock',
        }),
      );
      idleRepo.advanceMockTimeByMs(12 * 60 * 60 * 1000);

      const unlock = await idleRepo.unlockPassword({
        sessionId: cashier.id,
        password: MOCK_PHASE00_CASHIER_CREDENTIAL.password,
      });
      expect(unlock.outcome).toBe('FAILED');
      if (unlock.outcome === 'FAILED') {
        expect(unlock.error.code).toBe('SESSION_EXPIRED');
      }
    });

    it('SESS-05: revoked membership revokes the session and blocks re-authentication', async () => {
      const repo = createRepo();
      const cashierSession = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );
      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const memberships = ok(
        await repo.listWorkspaceMemberships({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      const cashierMembership = expectMembership(
        memberships.items,
        MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
        DEFAULT_WORKSPACE,
      );

      ok(
        await repo.revokeMembership({
          membershipId: cashierMembership.id,
          idempotencyKey: 'sess-05-revoke',
          expectedStatus: 'ACTIVE',
        }),
      );

      const refresh = await repo.refreshSession({
        sessionId: cashierSession.id,
        idempotencyKey: 'sess-05-refresh',
      });
      failedWith(refresh, 'SESSION_REVOKED');

      const reauth = await signIn(
        repo,
        MOCK_PHASE00_CASHIER_CREDENTIAL.email,
        MOCK_PHASE00_CASHIER_CREDENTIAL.password,
      );
      expect(reauth.outcome).toBe('FAILED');
      if (reauth.outcome === 'FAILED') {
        expect(reauth.error.code).toBe('INVALID_CREDENTIALS');
      }
    });

    it('SESS-06: signOut from ACTIVE and LOCKED clears identity and revokes the session', async () => {
      const repo = createRepo();
      const owner = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_OWNER_CREDENTIAL.email,
          MOCK_PHASE00_OWNER_CREDENTIAL.password,
        ),
      );

      const signedOut = ok(
        await repo.signOut({
          sessionId: owner.id,
          idempotencyKey: 'sess-06-signout-active',
        }),
      );
      expect(signedOut.status).toBe('UNAUTHENTICATED');
      expect(ok(await repo.readSession({ sessionId: owner.id })).status).toBe(
        'REVOKED',
      );

      const reauthenticated = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_OWNER_CREDENTIAL.email,
          MOCK_PHASE00_OWNER_CREDENTIAL.password,
        ),
      );
      ok(
        await repo.lockSession({
          sessionId: reauthenticated.id,
          idempotencyKey: 'sess-06-lock',
        }),
      );

      const signedOutLocked = ok(
        await repo.signOut({
          sessionId: reauthenticated.id,
          idempotencyKey: 'sess-06-signout-locked',
        }),
      );
      expect(signedOutLocked.status).toBe('UNAUTHENTICATED');
      expect(
        ok(await repo.readSession({ sessionId: reauthenticated.id })).status,
      ).toBe('REVOKED');
    });
  });

  describe('unauthorized and cross-workspace requests', () => {
    it('AUTHZ-01: MFA_PENDING and unauthenticated callers are denied protected operations', async () => {
      const repo = createRepo();
      const admin = await signIn(
        repo,
        MOCK_PHASE00_ADMIN_CREDENTIAL.email,
        MOCK_PHASE00_ADMIN_CREDENTIAL.password,
      );
      expect(admin.outcome).toBe('MFA_PENDING');
      if (admin.outcome !== 'MFA_PENDING') {
        throw new Error('expected MFA_PENDING session');
      }

      const blocked = await repo.issueInvitation({
        email: 'blocked@phase00.example.test',
        workspaceId: DEFAULT_WORKSPACE,
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        idempotencyKey: 'authz-01-mfa-blocked',
      });
      failedWith(blocked, 'UNAUTHENTICATED');

      await repo.signOut({
        sessionId: admin.session.id,
        idempotencyKey: 'authz-01-signout',
      });

      const anonymous = await repo.refreshSession({
        sessionId: 'phase00-session-does-not-exist',
        idempotencyKey: 'authz-01-anonymous',
      });
      failedWith(anonymous, 'UNAUTHENTICATED');
    });

    it('AUTHZ-02: spoofed authority fields are rejected and a cashier cannot elevate via invitedRole', async () => {
      const repo = createRepo();
      const cashier = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );
      expect(cashier.id).toBeDefined();

      const spoofed = {
        email: 'invitee@phase00.example.test',
        workspaceId: DEFAULT_WORKSPACE,
        purpose: 'WORKSPACE_MEMBER' as const,
        invitedRole: 'OWNER' as const,
        idempotencyKey: 'authz-02-spoof',
        userId: MOCK_PHASE00_OWNER_CREDENTIAL.userId,
        role: 'OWNER',
      };

      await expect(
        repo.issueInvitation(
          spoofed as unknown as Parameters<
            MockPhase00AuthRepo['issueInvitation']
          >[0],
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION' });

      const elevationAttempt = await repo.issueInvitation({
        email: 'invitee@phase00.example.test',
        workspaceId: DEFAULT_WORKSPACE,
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'OWNER',
        idempotencyKey: 'authz-02-elevation',
      });
      failedWith(elevationAttempt, 'FORBIDDEN');
    });

    it('AUTHZ-03: workspace actors cannot target another workspace', async () => {
      const repo = createRepo();
      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const crossIssue = await repo.issueInvitation({
        email: 'cross@phase00.example.test',
        workspaceId: HARBOR_WORKSPACE,
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        idempotencyKey: 'authz-03-cross-issue',
      });
      failedWith(crossIssue, 'FORBIDDEN');

      const crossList = await repo.listWorkspaceMemberships({
        workspaceId: HARBOR_WORKSPACE,
        limit: 100,
      });
      failedWith(crossList, 'FORBIDDEN');

      const crossTransfer = await repo.transferWorkspaceAccess({
        workspaceId: HARBOR_WORKSPACE,
        toUserId: MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.userId,
        role: 'CASHIER',
        idempotencyKey: 'authz-03-cross-transfer',
      });
      failedWith(crossTransfer, 'FORBIDDEN');

      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.email,
            MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const harborCrossList = await repo.listWorkspaceMemberships({
        workspaceId: DEFAULT_WORKSPACE,
        limit: 100,
      });
      failedWith(harborCrossList, 'FORBIDDEN');
    });

    it('AUTHZ-04: workspace owners cannot run ADMIN-only operations or grant platform ADMIN', async () => {
      const repo = createRepo();
      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const reset = await repo.initiateAdminPasswordReset({
        targetUserId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
        idempotencyKey: 'authz-04-reset',
      });
      failedWith(reset, 'FORBIDDEN');

      const revokeAccount = await repo.revokeAccountAccess({
        userId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
        idempotencyKey: 'authz-04-revoke-account',
      });
      failedWith(revokeAccount, 'FORBIDDEN');

      const recovery = await repo.recoverAdminSupport({
        targetAdminUserId: MOCK_PHASE00_ADMIN_CREDENTIAL.userId,
        approverUserId: MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.userId,
        idempotencyKey: 'authz-04-recovery',
      });
      failedWith(recovery, 'FORBIDDEN');

      await expect(
        repo.transferWorkspaceAccess({
          workspaceId: DEFAULT_WORKSPACE,
          toUserId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
          role: 'ADMIN' as unknown as 'OWNER',
          idempotencyKey: 'authz-04-admin-role',
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION' });
    });

    it('AUTHZ-05: pending-workspace members cannot operate on the pending workspace', async () => {
      const repo = createRepo();
      const pendingOwner = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_PENDING_OWNER_CREDENTIAL.email,
          MOCK_PHASE00_PENDING_OWNER_CREDENTIAL.password,
        ),
      );
      expect(pendingOwner.actor.scope).toBe('WORKSPACE');
      if (pendingOwner.actor.scope !== 'WORKSPACE') {
        throw new Error('expected WORKSPACE actor');
      }
      expect(pendingOwner.actor.workspaceId).toBe(PENDING_WORKSPACE);

      const issue = await repo.issueInvitation({
        email: 'pending-invitee@phase00.example.test',
        workspaceId: PENDING_WORKSPACE,
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        idempotencyKey: 'authz-05-issue',
      });
      failedWith(issue, 'FORBIDDEN');

      const list = await repo.listWorkspaceMemberships({
        workspaceId: PENDING_WORKSPACE,
        limit: 100,
      });
      failedWith(list, 'FORBIDDEN');

      const transferPermission = await repo.updateWorkspaceTransferPermission({
        workspaceId: PENDING_WORKSPACE,
        transfersAllowed: false,
        idempotencyKey: 'authz-05-transfer',
      });
      failedWith(transferPermission, 'FORBIDDEN');

      const seed = createMockPhase00AuthSeed(FIXED_NOW);
      const pendingCashier = expectMembership(
        seed.memberships,
        MOCK_PHASE00_PENDING_CASHIER_CREDENTIAL.userId,
        PENDING_WORKSPACE,
      );

      const suspend = await repo.suspendMembership({
        membershipId: pendingCashier.id,
        idempotencyKey: 'authz-05-suspend',
        expectedStatus: 'ACTIVE',
      });
      failedWith(suspend, 'FORBIDDEN');
    });

    it('AUTHZ-06: the last active OWNER cannot be removed', async () => {
      const repo = createRepo();
      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.email,
            MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();
      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.email,
            MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const seed = createMockPhase00AuthSeed(FIXED_NOW);
      const ownerB = expectMembership(
        seed.memberships,
        MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.userId,
        HARBOR_WORKSPACE,
      );
      const ownerA = expectMembership(
        seed.memberships,
        MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.userId,
        HARBOR_WORKSPACE,
      );

      ok(
        await repo.revokeMembership({
          membershipId: ownerB.id,
          idempotencyKey: 'authz-06-revoke-b',
          expectedStatus: 'ACTIVE',
        }),
      );

      const lastOwner = await repo.revokeMembership({
        membershipId: ownerA.id,
        idempotencyKey: 'authz-06-revoke-last',
        expectedStatus: 'ACTIVE',
      });
      failedWith(lastOwner, 'CONFLICT');

      const remaining = ok(
        await repo.listWorkspaceMemberships({
          workspaceId: HARBOR_WORKSPACE,
          limit: 100,
        }),
      );
      expect(
        remaining.items.filter(
          (membership) =>
            membership.role === 'OWNER' && membership.status === 'ACTIVE',
        ),
      ).toHaveLength(1);
    });
  });

  describe('onboarding, invitations, recovery, and audit', () => {
    it('ONB-01: bootstrap succeeds once, then CONFLICTs (including concurrently)', async () => {
      const repo = createRepo();

      const first = ok(
        await repo.bootstrapFirstAdmin({
          email: 'bootstrap@phase00.example.test',
          password: 'bootstrap-password',
          idempotencyKey: 'onb-01-first',
        }),
      );
      expect(first.status).toBe('COMPLETED');
      expect(first.completedByUserId).toBe('phase00-bootstrap-admin');

      const second = await repo.bootstrapFirstAdmin({
        email: 'another@phase00.example.test',
        password: 'another-password',
        idempotencyKey: 'onb-01-second',
      });
      failedWith(second, 'CONFLICT');

      const existing = await repo.bootstrapFirstAdmin({
        email: MOCK_PHASE00_ADMIN_CREDENTIAL.email,
        password: MOCK_PHASE00_ADMIN_CREDENTIAL.password,
        idempotencyKey: 'onb-01-existing',
      });
      failedWith(existing, 'CONFLICT');

      const bootstrapSignIn = await signIn(
        repo,
        'bootstrap@phase00.example.test',
        'bootstrap-password',
      );
      expect(bootstrapSignIn.outcome).toBe('MFA_PENDING');
      if (bootstrapSignIn.outcome === 'MFA_PENDING') {
        ok(
          await repo.enrollTotp({
            sessionId: bootstrapSignIn.session.id,
            code: MOCK_PHASE00_TOTP_CODE,
            idempotencyKey: 'onb-01-enroll',
          }),
        );
        const verified = await repo.verifyTotpChallenge({
          sessionId: bootstrapSignIn.session.id,
          code: MOCK_PHASE00_TOTP_CODE,
        });
        expect(verified.outcome).toBe('AUTHENTICATED');
      }

      const raceRepo = createRepo();
      const race = await Promise.all([
        raceRepo.bootstrapFirstAdmin({
          email: 'race-a@phase00.example.test',
          password: 'race-a-password',
          idempotencyKey: 'onb-01-race-a',
        }),
        raceRepo.bootstrapFirstAdmin({
          email: 'race-b@phase00.example.test',
          password: 'race-b-password',
          idempotencyKey: 'onb-01-race-b',
        }),
      ]);
      expect(
        race.filter((result) => result.outcome === 'SUCCEEDED'),
      ).toHaveLength(1);
      const raceFailure = race.find((result) => result.outcome === 'FAILED');
      expect(raceFailure?.outcome).toBe('FAILED');
      if (raceFailure?.outcome === 'FAILED') {
        expect(raceFailure.error.code).toBe('CONFLICT');
      }
    });

    it('ONB-02: consuming the seeded invitation activates the account and marks it CONSUMED', async () => {
      const repo = createRepo();

      const consumed = ok(
        await repo.consumeInvitation({
          invitationToken: MOCK_PHASE00_SEED_INVITATION.token,
          email: MOCK_PHASE00_SEED_INVITATION.email,
          password: MOCK_PHASE00_SEED_INVITATION.password,
          idempotencyKey: 'onb-02-consume',
        }),
      );
      expect(consumed.status).toBe('ACTIVE');
      expect(consumed.status).toBe('ACTIVE');
      if (consumed.status !== 'ACTIVE') {
        throw new Error('expected ACTIVE session after invitation consumption');
      }
      expect(consumed.actor.scope).toBe('WORKSPACE');
      if (consumed.actor.scope === 'WORKSPACE') {
        expect(consumed.actor.workspaceId).toBe(DEFAULT_WORKSPACE);
        expect(consumed.actor.workspaceRole).toBe('CASHIER');
      }

      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const invitations = ok(
        await repo.listInvitations({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      const invitation = invitations.items.find(
        (entry) => entry.id === MOCK_PHASE00_SEED_INVITATION.invitationId,
      );
      expect(invitation?.status).toBe('CONSUMED');

      const replay = await repo.consumeInvitation({
        invitationToken: MOCK_PHASE00_SEED_INVITATION.token,
        email: MOCK_PHASE00_SEED_INVITATION.email,
        password: MOCK_PHASE00_SEED_INVITATION.password,
        idempotencyKey: 'onb-02-replay',
      });
      failedWith(replay, 'INVALID_OR_EXPIRED_PROOF');

      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_SEED_INVITATION.email,
            MOCK_PHASE00_SEED_INVITATION.password,
          ),
        ).id,
      ).toBeDefined();
    });

    it('ONB-03: expired, revoked, wrong-email, and reused invitations are all rejected', async () => {
      const expiredRepo = createRepo();
      const expired = await expiredRepo.consumeInvitation({
        invitationToken: MOCK_PHASE00_EXPIRED_INVITATION_TOKEN,
        email: 'expired-invitee@phase00.example.test',
        password: 'expired-password',
        idempotencyKey: 'onb-03-expired',
      });
      failedWith(expired, 'INVALID_OR_EXPIRED_PROOF');

      const reusedRepo = createRepo();
      const first = await reusedRepo.consumeInvitation({
        invitationToken: MOCK_PHASE00_SEED_INVITATION.token,
        email: MOCK_PHASE00_SEED_INVITATION.email,
        password: MOCK_PHASE00_SEED_INVITATION.password,
        idempotencyKey: 'onb-03-reused-a',
      });
      expect(first.outcome).toBe('SUCCEEDED');
      const reused = await reusedRepo.consumeInvitation({
        invitationToken: MOCK_PHASE00_SEED_INVITATION.token,
        email: MOCK_PHASE00_SEED_INVITATION.email,
        password: MOCK_PHASE00_SEED_INVITATION.password,
        idempotencyKey: 'onb-03-reused-b',
      });
      failedWith(reused, 'INVALID_OR_EXPIRED_PROOF');

      const revokedRepo = createRepo();
      expect(
        authenticated(
          await signIn(
            revokedRepo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const issued = ok(
        await revokedRepo.issueInvitation({
          email: 'revoked-invitee@phase00.example.test',
          workspaceId: DEFAULT_WORKSPACE,
          purpose: 'WORKSPACE_MEMBER',
          invitedRole: 'CASHIER',
          idempotencyKey: 'onb-03-revoke-issue',
        }),
      );
      ok(
        await revokedRepo.revokeInvitation({
          invitationId: issued.id,
          idempotencyKey: 'onb-03-revoke',
          expectedStatus: 'PENDING',
        }),
      );

      const revokedToken = revokedRepo.mockInvitationTokenFor(issued.id);
      expect(revokedToken).toBeTruthy();
      if (!revokedToken) {
        throw new Error('missing revoked invitation token');
      }

      const revoked = await revokedRepo.consumeInvitation({
        invitationToken: revokedToken,
        email: 'revoked-invitee@phase00.example.test',
        password: 'revoked-password',
        idempotencyKey: 'onb-03-revoked-consume',
      });
      failedWith(revoked, 'INVALID_OR_EXPIRED_PROOF');

      const wrongEmailRepo = createRepo();
      expect(
        authenticated(
          await signIn(
            wrongEmailRepo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const issuedWrongEmail = ok(
        await wrongEmailRepo.issueInvitation({
          email: 'wrong-email-invitee@phase00.example.test',
          workspaceId: DEFAULT_WORKSPACE,
          purpose: 'WORKSPACE_MEMBER',
          invitedRole: 'CASHIER',
          idempotencyKey: 'onb-03-wrong-email-issue',
        }),
      );

      const wrongEmailToken = wrongEmailRepo.mockInvitationTokenFor(
        issuedWrongEmail.id,
      );
      expect(wrongEmailToken).toBeTruthy();
      if (!wrongEmailToken) {
        throw new Error('missing wrong-email invitation token');
      }

      const wrongEmail = await wrongEmailRepo.consumeInvitation({
        invitationToken: wrongEmailToken,
        email: 'someone-else@phase00.example.test',
        password: 'whatever1',
        idempotencyKey: 'onb-03-wrong-email',
      });
      failedWith(wrongEmail, 'INVALID_OR_EXPIRED_PROOF');
    });

    it('REC-01: admin reset writes an audit event without exposing a password', async () => {
      const repo = createRepo();
      const admin = await authenticatedAdmin(repo);

      const reset = ok(
        await repo.initiateAdminPasswordReset({
          targetUserId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
          idempotencyKey: 'rec-01-reset',
        }),
      );
      expect(reset.accepted).toBe(true);

      const audits = ok(
        await repo.listAuthAuditEvents({ workspaceId: null, limit: 100 }),
      );
      const event = audits.items.find(
        (entry) =>
          entry.operation === 'PASSWORD_RESET_INITIATED' &&
          entry.targetId === MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
      );
      expect(event).toBeDefined();
      if (event) {
        expect(event.actor?.userId).toBe(MOCK_PHASE00_ADMIN_CREDENTIAL.userId);
        expect(event.workspaceId).toBeNull();
        expect(event.serverTimestamp).toBeTruthy();
        expect(JSON.stringify(event.metadata)).not.toContain(
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        );
      }

      const unknown = ok(
        await repo.requestPasswordReset({
          email: 'unknown@phase00.example.test',
        }),
      );
      expect(unknown.accepted).toBe(true);
    });

    it('REC-02: self-approval is rejected and a distinct second approver succeeds with audit', async () => {
      const repo = createRepo();

      ok(
        await repo.bootstrapFirstAdmin({
          email: 'support-admin@phase00.example.test',
          password: 'support-admin-password',
          idempotencyKey: 'rec-02-bootstrap',
        }),
      );

      const supportSignIn = await signIn(
        repo,
        'support-admin@phase00.example.test',
        'support-admin-password',
      );
      expect(supportSignIn.outcome).toBe('MFA_PENDING');
      if (supportSignIn.outcome !== 'MFA_PENDING') {
        throw new Error('expected MFA_PENDING bootstrap admin');
      }
      ok(
        await repo.enrollTotp({
          sessionId: supportSignIn.session.id,
          code: MOCK_PHASE00_TOTP_CODE,
          idempotencyKey: 'rec-02-enroll',
        }),
      );
      expect(
        (
          await repo.verifyTotpChallenge({
            sessionId: supportSignIn.session.id,
            code: MOCK_PHASE00_TOTP_CODE,
          })
        ).outcome,
      ).toBe('AUTHENTICATED');

      await expect(
        repo.recoverAdminSupport({
          targetAdminUserId: MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.userId,
          approverUserId: MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.userId,
          idempotencyKey: 'rec-02-self-target',
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION' });

      const selfActor = await repo.recoverAdminSupport({
        targetAdminUserId: MOCK_PHASE00_ADMIN_CREDENTIAL.userId,
        approverUserId: 'phase00-bootstrap-admin',
        idempotencyKey: 'rec-02-self-actor',
      });
      failedWith(selfActor, 'FORBIDDEN');

      const distinct = ok(
        await repo.recoverAdminSupport({
          targetAdminUserId: MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.userId,
          approverUserId: MOCK_PHASE00_ADMIN_CREDENTIAL.userId,
          idempotencyKey: 'rec-02-distinct',
        }),
      );
      expect(distinct.accepted).toBe(true);

      const audits = ok(
        await repo.listAuthAuditEvents({ workspaceId: null, limit: 100 }),
      );
      expect(
        audits.items.some(
          (entry) =>
            entry.operation === 'ADMIN_SUPPORT_RECOVERY_COMPLETED' &&
            entry.targetId === MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.userId,
        ),
      ).toBe(true);
    });

    it('AUD-01: audited operations record redacted, server-timestamped events with no secrets', async () => {
      const ownerRepo = createRepo();
      const owner = authenticated(
        await signIn(
          ownerRepo,
          MOCK_PHASE00_OWNER_CREDENTIAL.email,
          MOCK_PHASE00_OWNER_CREDENTIAL.password,
        ),
      );
      ok(
        await ownerRepo.changePassword({
          currentPassword: MOCK_PHASE00_OWNER_CREDENTIAL.password,
          newPassword: 'brand-new-owner-password',
          idempotencyKey: 'aud-01-change',
        }),
      );
      await ownerRepo.signOut({
        sessionId: owner.id,
        idempotencyKey: 'aud-01-signout',
      });

      const repo = createRepo();
      const admin = await authenticatedAdmin(repo);

      ok(
        await repo.issueInvitation({
          email: 'audit-invitee@phase00.example.test',
          workspaceId: DEFAULT_WORKSPACE,
          purpose: 'WORKSPACE_MEMBER',
          invitedRole: 'CASHIER',
          idempotencyKey: 'aud-01-issue',
        }),
      );
      ok(
        await repo.initiateAdminPasswordReset({
          targetUserId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
          idempotencyKey: 'aud-01-reset',
        }),
      );
      ok(
        await repo.revokeAccountAccess({
          userId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
          idempotencyKey: 'aud-01-revoke',
        }),
      );

      const audits = ok(
        await repo.listAuthAuditEvents({ workspaceId: null, limit: 100 }),
      );
      expect(audits.items.length).toBeGreaterThan(0);

      const serialized = JSON.stringify(audits.items);
      expect(serialized).not.toContain(MOCK_PHASE00_ADMIN_CREDENTIAL.password);
      expect(serialized).not.toContain(MOCK_PHASE00_TOTP_CODE);
      expect(serialized).not.toContain(MOCK_PHASE00_SEED_INVITATION.token);

      for (const event of audits.items) {
        expect(event.serverTimestamp).toBeTruthy();
        expect(event.operation).toBeTruthy();
        expect(event.targetId).toBeTruthy();
      }

      expect(
        redactAuthAuditMetadata({
          password: 'secret',
          totpSecret: 'secret',
          token: 'secret',
          note: 'keep-me',
        }),
      ).toEqual({ note: 'keep-me' });
      expect(
        redactAuthAuditMetadata({ note: 'password=hunter2' }),
      ).not.toHaveProperty('note');
    });
  });

  describe('idempotency, concurrency, stale state, and connectivity', () => {
    it('CONC-01: idempotency replays avoid duplicate mutations or audit side effects', async () => {
      const enrollRepo = createRepo();
      const unenrolled = await signIn(
        enrollRepo,
        MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.email,
        MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.password,
      );
      expect(unenrolled.outcome).toBe('MFA_PENDING');
      if (unenrolled.outcome !== 'MFA_PENDING') {
        throw new Error('expected MFA_PENDING unenrolled admin');
      }

      const firstEnroll = ok(
        await enrollRepo.enrollTotp({
          sessionId: unenrolled.session.id,
          code: MOCK_PHASE00_TOTP_CODE,
          idempotencyKey: 'conc-01-enroll',
        }),
      );
      const secondEnroll = ok(
        await enrollRepo.enrollTotp({
          sessionId: unenrolled.session.id,
          code: MOCK_PHASE00_TOTP_CODE,
          idempotencyKey: 'conc-01-enroll',
        }),
      );
      expect(secondEnroll.userId).toBe(firstEnroll.userId);

      const unenrolledVerification = await enrollRepo.verifyTotpChallenge({
        sessionId: unenrolled.session.id,
        code: MOCK_PHASE00_TOTP_CODE,
      });
      if (unenrolledVerification.outcome !== 'AUTHENTICATED') {
        throw new Error(
          `expected authenticated unenrolled admin, got ${unenrolledVerification.outcome}`,
        );
      }
      expect(unenrolledVerification.session.status).toBe('ACTIVE');

      const enrollAudits = ok(
        await enrollRepo.listAuthAuditEvents({ workspaceId: null, limit: 100 }),
      );
      expect(
        enrollAudits.items.filter(
          (entry) => entry.operation === 'ADMIN_TOTP_ENROLLED',
        ),
      ).toHaveLength(1);

      const consumeRepo = createRepo();
      const firstConsume = ok(
        await consumeRepo.consumeInvitation({
          invitationToken: MOCK_PHASE00_SEED_INVITATION.token,
          email: MOCK_PHASE00_SEED_INVITATION.email,
          password: MOCK_PHASE00_SEED_INVITATION.password,
          idempotencyKey: 'conc-01-consume',
        }),
      );
      const secondConsume = ok(
        await consumeRepo.consumeInvitation({
          invitationToken: MOCK_PHASE00_SEED_INVITATION.token,
          email: MOCK_PHASE00_SEED_INVITATION.email,
          password: MOCK_PHASE00_SEED_INVITATION.password,
          idempotencyKey: 'conc-01-consume',
        }),
      );
      expect(firstConsume.status).toBe('ACTIVE');
      expect(secondConsume.status).toBe('ACTIVE');
      if (
        firstConsume.status !== 'ACTIVE' ||
        secondConsume.status !== 'ACTIVE'
      ) {
        throw new Error('expected ACTIVE consumed sessions');
      }
      expect(secondConsume.id).toBe(firstConsume.id);

      expect(
        authenticated(
          await signIn(
            consumeRepo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const consumeAudits = ok(
        await consumeRepo.listAuthAuditEvents({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      expect(
        consumeAudits.items.filter(
          (entry) => entry.operation === 'INVITATION_CONSUMED',
        ),
      ).toHaveLength(1);

      const recoveryRepo = createRepo();
      const adminSession = await authenticatedAdmin(recoveryRepo);

      const firstReset = ok(
        await recoveryRepo.initiateAdminPasswordReset({
          targetUserId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
          idempotencyKey: 'conc-01-reset',
        }),
      );
      const secondReset = ok(
        await recoveryRepo.initiateAdminPasswordReset({
          targetUserId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
          idempotencyKey: 'conc-01-reset',
        }),
      );
      expect(secondReset.accepted).toBe(firstReset.accepted);

      const recoveryAudits = ok(
        await recoveryRepo.listAuthAuditEvents({
          workspaceId: null,
          limit: 100,
        }),
      );
      expect(
        recoveryAudits.items.filter(
          (entry) => entry.operation === 'PASSWORD_RESET_INITIATED',
        ),
      ).toHaveLength(1);

      const membershipRepo = createRepo();
      expect(
        authenticated(
          await signIn(
            membershipRepo,
            MOCK_PHASE00_CASHIER_CREDENTIAL.email,
            MOCK_PHASE00_CASHIER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();
      expect(
        authenticated(
          await signIn(
            membershipRepo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const memberships = ok(
        await membershipRepo.listWorkspaceMemberships({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      const cashierMembership = expectMembership(
        memberships.items,
        MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
        DEFAULT_WORKSPACE,
      );

      const firstSuspend = ok(
        await membershipRepo.suspendMembership({
          membershipId: cashierMembership.id,
          idempotencyKey: 'conc-01-suspend',
          expectedStatus: 'ACTIVE',
        }),
      );
      const secondSuspend = ok(
        await membershipRepo.suspendMembership({
          membershipId: cashierMembership.id,
          idempotencyKey: 'conc-01-suspend',
          expectedStatus: 'ACTIVE',
        }),
      );
      expect(secondSuspend.id).toBe(firstSuspend.id);

      const membershipAudits = ok(
        await membershipRepo.listAuthAuditEvents({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      expect(
        membershipAudits.items.filter(
          (entry) => entry.operation === 'MEMBERSHIP_SUSPENDED',
        ),
      ).toHaveLength(1);

      const sessionRepo = createRepo();
      const cashierForSession = authenticated(
        await signIn(
          sessionRepo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );
      expect(
        authenticated(
          await signIn(
            sessionRepo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const firstRevoke = ok(
        await sessionRepo.revokeSession({
          sessionId: cashierForSession.id,
          idempotencyKey: 'conc-01-revoke-session',
          expectedStatus: 'ACTIVE',
        }),
      );
      const secondRevoke = ok(
        await sessionRepo.revokeSession({
          sessionId: cashierForSession.id,
          idempotencyKey: 'conc-01-revoke-session',
          expectedStatus: 'ACTIVE',
        }),
      );
      expect(secondRevoke.id).toBe(firstRevoke.id);

      const sessionAudits = ok(
        await sessionRepo.listAuthAuditEvents({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      expect(
        sessionAudits.items.filter(
          (entry) => entry.operation === 'SESSION_REVOKED',
        ),
      ).toHaveLength(1);
    });

    it('CONC-02: stale expected status/updatedAt returns CONFLICT without mutation', async () => {
      const repo = createRepo();
      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_OWNER_CREDENTIAL.email,
            MOCK_PHASE00_OWNER_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const memberships = ok(
        await repo.listWorkspaceMemberships({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      const cashierMembership = expectMembership(
        memberships.items,
        MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
        DEFAULT_WORKSPACE,
      );

      const staleUpdatedAt = await repo.suspendMembership({
        membershipId: cashierMembership.id,
        idempotencyKey: 'conc-02-stale-updated',
        expectedStatus: 'ACTIVE',
        expectedUpdatedAt: '2020-01-01T00:00:00.000Z',
      });
      failedWith(staleUpdatedAt, 'CONFLICT');

      const staleStatus = await repo.suspendMembership({
        membershipId: cashierMembership.id,
        idempotencyKey: 'conc-02-stale-status',
        expectedStatus: 'SUSPENDED',
      });
      failedWith(staleStatus, 'CONFLICT');

      const after = ok(
        await repo.listWorkspaceMemberships({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      expect(
        after.items.find((entry) => entry.id === cashierMembership.id)?.status,
      ).toBe('ACTIVE');

      const issued = ok(
        await repo.issueInvitation({
          email: 'stale-invitee@phase00.example.test',
          workspaceId: DEFAULT_WORKSPACE,
          purpose: 'WORKSPACE_MEMBER',
          invitedRole: 'CASHIER',
          idempotencyKey: 'conc-02-issue',
        }),
      );

      const staleInvitation = await repo.revokeInvitation({
        invitationId: issued.id,
        idempotencyKey: 'conc-02-stale-invitation',
        expectedStatus: 'PENDING',
        expectedUpdatedAt: '2020-01-01T00:00:00.000Z',
      });
      failedWith(staleInvitation, 'CONFLICT');

      const afterInvitation = ok(
        await repo.listInvitations({
          workspaceId: DEFAULT_WORKSPACE,
          limit: 100,
        }),
      );
      expect(
        afterInvitation.items.find((entry) => entry.id === issued.id)?.status,
      ).toBe('PENDING');
    });

    it('CONC-03: concurrent invitation consumption and bootstrap have a single winner', async () => {
      const consumeRepo = createRepo();
      const consumeResults = await Promise.all([
        consumeRepo.consumeInvitation({
          invitationToken: MOCK_PHASE00_SEED_INVITATION.token,
          email: MOCK_PHASE00_SEED_INVITATION.email,
          password: MOCK_PHASE00_SEED_INVITATION.password,
          idempotencyKey: 'conc-03-consume-a',
        }),
        consumeRepo.consumeInvitation({
          invitationToken: MOCK_PHASE00_SEED_INVITATION.token,
          email: MOCK_PHASE00_SEED_INVITATION.email,
          password: MOCK_PHASE00_SEED_INVITATION.password,
          idempotencyKey: 'conc-03-consume-b',
        }),
      ]);
      expect(
        consumeResults.filter((result) => result.outcome === 'SUCCEEDED'),
      ).toHaveLength(1);
      const consumeFailure = consumeResults.find(
        (result) => result.outcome === 'FAILED',
      );
      expect(consumeFailure?.outcome).toBe('FAILED');
      if (consumeFailure?.outcome === 'FAILED') {
        expect(consumeFailure.error.code).toBe('INVALID_OR_EXPIRED_PROOF');
      }

      const bootstrapRepo = createRepo();
      const bootstrapResults = await Promise.all([
        bootstrapRepo.bootstrapFirstAdmin({
          email: 'conc-03-race-a@phase00.example.test',
          password: 'conc-03-race-a-password',
          idempotencyKey: 'conc-03-bootstrap-a',
        }),
        bootstrapRepo.bootstrapFirstAdmin({
          email: 'conc-03-race-b@phase00.example.test',
          password: 'conc-03-race-b-password',
          idempotencyKey: 'conc-03-bootstrap-b',
        }),
      ]);
      expect(
        bootstrapResults.filter((result) => result.outcome === 'SUCCEEDED'),
      ).toHaveLength(1);
      const bootstrapFailure = bootstrapResults.find(
        (result) => result.outcome === 'FAILED',
      );
      expect(bootstrapFailure?.outcome).toBe('FAILED');
      if (bootstrapFailure?.outcome === 'FAILED') {
        expect(bootstrapFailure.error.code).toBe('CONFLICT');
      }
    });

    it('CONC-04: concurrent removal of two harbor OWNERS preserves one active OWNER', async () => {
      const repo = createRepo();
      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.email,
            MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();
      expect(
        authenticated(
          await signIn(
            repo,
            MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.email,
            MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.password,
          ),
        ).id,
      ).toBeDefined();

      const seed = createMockPhase00AuthSeed(FIXED_NOW);
      const ownerA = expectMembership(
        seed.memberships,
        MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.userId,
        HARBOR_WORKSPACE,
      );
      const ownerB = expectMembership(
        seed.memberships,
        MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.userId,
        HARBOR_WORKSPACE,
      );

      const results = await Promise.all([
        repo.revokeMembership({
          membershipId: ownerB.id,
          idempotencyKey: 'conc-04-revoke-b',
          expectedStatus: 'ACTIVE',
        }),
        repo.revokeMembership({
          membershipId: ownerA.id,
          idempotencyKey: 'conc-04-revoke-a',
          expectedStatus: 'ACTIVE',
        }),
      ]);

      expect(
        results.filter((result) => result.outcome === 'SUCCEEDED'),
      ).toHaveLength(1);
      const failure = results.find((result) => result.outcome === 'FAILED');
      expect(failure?.outcome).toBe('FAILED');
      if (failure?.outcome === 'FAILED') {
        expect(failure.error.code).toBe('CONFLICT');
      }

      const remaining = ok(
        await repo.listWorkspaceMemberships({
          workspaceId: HARBOR_WORKSPACE,
          limit: 100,
        }),
      );
      expect(
        remaining.items.filter(
          (membership) =>
            membership.role === 'OWNER' && membership.status === 'ACTIVE',
        ),
      ).toHaveLength(1);
    });

    it('NET-01: offline signIn/unlockPassword return SERVICE_UNAVAILABLE without unlocking', async () => {
      const repo = createRepo();
      const cashier = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_CASHIER_CREDENTIAL.email,
          MOCK_PHASE00_CASHIER_CREDENTIAL.password,
        ),
      );
      ok(
        await repo.lockSession({
          sessionId: cashier.id,
          idempotencyKey: 'net-01-lock',
        }),
      );

      repo.setOnline(false);

      const offlineSignIn = await signIn(
        repo,
        MOCK_PHASE00_OWNER_CREDENTIAL.email,
        MOCK_PHASE00_OWNER_CREDENTIAL.password,
      );
      failedSignInWith(offlineSignIn, 'SERVICE_UNAVAILABLE');

      const offlineUnlock = await repo.unlockPassword({
        sessionId: cashier.id,
        password: MOCK_PHASE00_CASHIER_CREDENTIAL.password,
      });
      expect(offlineUnlock.outcome).toBe('FAILED');
      if (offlineUnlock.outcome === 'FAILED') {
        expect(offlineUnlock.error.code).toBe('SERVICE_UNAVAILABLE');
      }

      expect(ok(await repo.readSession({ sessionId: cashier.id })).status).toBe(
        'LOCKED',
      );
    });

    it('NET-02: an offline ACTIVE session is retained until its normal 12h expiry', async () => {
      const repo = createRepo();
      const owner = authenticated(
        await signIn(
          repo,
          MOCK_PHASE00_OWNER_CREDENTIAL.email,
          MOCK_PHASE00_OWNER_CREDENTIAL.password,
        ),
      );

      repo.setOnline(false);

      const retained = ok(await repo.readSession({ sessionId: owner.id }));
      expect(retained.status).toBe('ACTIVE');

      const offlineRefresh = await repo.refreshSession({
        sessionId: owner.id,
        idempotencyKey: 'net-02-refresh',
      });
      failedWith(offlineRefresh, 'SERVICE_UNAVAILABLE');

      const offlineList = await repo.listWorkspaceMemberships({
        workspaceId: DEFAULT_WORKSPACE,
        limit: 100,
      });
      failedWith(offlineList, 'SERVICE_UNAVAILABLE');

      repo.setOnline(true);
      repo.advanceMockTimeByMs(12 * 60 * 60 * 1000);

      const expiredRefresh = await repo.refreshSession({
        sessionId: owner.id,
        idempotencyKey: 'net-02-expired-refresh',
      });
      failedWith(expiredRefresh, 'SESSION_EXPIRED');
    });
  });
});
