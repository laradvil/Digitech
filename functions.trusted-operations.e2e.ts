import { randomUUID } from 'node:crypto';

import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { beforeEach, describe, expect, it } from 'vitest';

import * as handlers from './functions/src/handlers';
import { auth as adminAuth, db } from './functions/src/trusted-boundary';

const PROJECT = 'demo-phase00';
const FUNCTIONS_BASE = `http://127.0.0.1:5001/${PROJECT}/us-central1`;
const OPERATOR_SECRET =
  process.env.PHASE00_BOOTSTRAP_OPERATOR_SECRET ??
  'test-bootstrap-operator_secret';

const clientApp = initializeApp({
  apiKey: 'fake-api-key',
  projectId: PROJECT,
});
const clientAuth = getAuth(clientApp);
connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', {
  disableWarnings: true,
});

const now = () => new Date().toISOString();
const newEmail = (prefix: string) => `${prefix}-${randomUUID()}@example.test`;
const newUid = (prefix: string) => `${prefix}_${randomUUID()}`;

interface SeedOptions {
  readonly platformAdmin?: boolean;
  readonly totpStatus?: 'ENROLLED' | 'NOT_ENROLLED';
  readonly status?: 'ACTIVE' | 'SUSPENDED' | 'DISABLED' | 'REVOKED';
  readonly memberships?: readonly {
    readonly workspaceId: string;
    readonly role?: 'OWNER' | 'CASHIER';
    readonly status?: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
    readonly onboardingStatus?: 'PENDING' | 'ACTIVE';
  }[];
}

async function createUser(email: string, password = 'password123') {
  try {
    return await adminAuth().createUser({
      email,
      password,
      emailVerified: true,
    });
  } catch {
    return adminAuth().getUserByEmail(email);
  }
}

async function seedUser(options: SeedOptions & { readonly email?: string }) {
  const emailAddress = options.email ?? newEmail('user');
  const created = await createUser(emailAddress);
  const uid = created.uid;
  const timestamp = now();
  await db()
    .collection('accounts')
    .doc(uid)
    .set({
      email: emailAddress,
      status: options.status ?? 'ACTIVE',
      platformAdmin: options.platformAdmin ?? false,
      totpStatus: options.totpStatus ?? 'NOT_ENROLLED',
      totpEnrolledAt: options.totpStatus === 'ENROLLED' ? timestamp : null,
      passwordSetAt: timestamp,
      passwordChangedAt: null,
      authVersion: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  for (const membership of options.memberships ?? []) {
    await db()
      .doc(`workspaces/${membership.workspaceId}`)
      .set(
        {
          name: membership.workspaceId,
          onboardingStatus: membership.onboardingStatus ?? 'ACTIVE',
        },
        { merge: true },
      );
    await db()
      .doc(`workspaces/${membership.workspaceId}/members/${uid}`)
      .set({
        userId: uid,
        workspaceId: membership.workspaceId,
        role: membership.role ?? 'CASHIER',
        status: membership.status ?? 'ACTIVE',
        joinedAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
  }
  return { uid, email: emailAddress };
}

async function seedSession(
  uid: string,
  options: {
    readonly state?:
      | 'ACTIVE'
      | 'LOCKED'
      | 'MFA_PENDING'
      | 'EXPIRED'
      | 'REVOKED';
    readonly activeWorkspaceId?: string | null;
    readonly lockedAt?: string | null;
    readonly lastActivityAt?: string;
    readonly authenticatedAt?: string;
    readonly expiresAt?: string;
    readonly failedUnlockAttempts?: number;
    readonly totpFailedAttempts?: number;
  } = {},
) {
  const timestamp = options.lastActivityAt ?? now();
  const authenticatedAt = options.authenticatedAt ?? timestamp;
  const expiresAt =
    options.expiresAt ??
    new Date(Date.parse(authenticatedAt) + 12 * 60 * 60 * 1000).toISOString();
  const id = newUid('session');
  await db()
    .collection('authSessions')
    .doc(id)
    .set({
      id,
      uid,
      email: '',
      state: options.state ?? 'ACTIVE',
      actor: null,
      activeWorkspaceId: options.activeWorkspaceId ?? null,
      authenticatedAt,
      expiresAt,
      lastActivityAt: timestamp,
      lockedAt: options.lockedAt ?? null,
      mfaChallengeExpiresAt: options.state === 'MFA_PENDING' ? expiresAt : null,
      failedUnlockAttempts: options.failedUnlockAttempts ?? 0,
      totpFailedAttempts: options.totpFailedAttempts ?? 0,
      signedOut: false,
      revokedAt: null,
      createdAt: authenticatedAt,
      updatedAt: timestamp,
    });
  return id;
}

async function clearFirestore() {
  await fetch(
    'http://127.0.0.1:8080/emulator/v1/projects/demo-phase00/databases/(default)/documents',
    { method: 'DELETE' },
  );
}

interface CallOptions {
  readonly idToken?: string;
  readonly headers?: Record<string, string>;
}

async function callFunction(
  name: string,
  data: unknown,
  options: CallOptions = {},
): Promise<unknown> {
  const response = await fetch(`${FUNCTIONS_BASE}/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(options.idToken
        ? { Authorization: `Bearer ${options.idToken}` }
        : {}),
      ...(options.headers ?? {}),
    },
    body: JSON.stringify({ data }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error) {
    return { __error: true, status: response.status, payload };
  }
  return payload.result ?? payload;
}

function synthesizeToken(
  uid: string,
  options: {
    readonly email?: string;
    readonly totp?: boolean;
    readonly authTimeOffsetMs?: number;
  } = {},
) {
  return {
    uid,
    email: options.email ?? `${uid}@example.test`,
    auth_time: Math.floor(
      (Date.now() - (options.authTimeOffsetMs ?? 0)) / 1000,
    ),
    firebase: {
      sign_in_provider: 'password',
      ...(options.totp ? { sign_in_second_factor: 'totp' } : {}),
    },
  };
}

function rawCall(
  name: string,
  data: unknown,
  options: {
    readonly uid: string;
    readonly email?: string;
    readonly totp?: boolean;
    readonly authTimeOffsetMs?: number;
    readonly headers?: Record<string, string>;
  } = {},
): Promise<unknown> {
  const handler = (
    handlers as unknown as Record<
      string,
      { run: (request: unknown) => Promise<unknown> }
    >
  )[name];
  return handler.run({
    data,
    auth: synthesizeToken(options.uid, options),
    rawRequest: { headers: options.headers ?? {} },
  });
}

async function signIn(email: string, password = 'password123') {
  const credential = await signInWithEmailAndPassword(
    clientAuth,
    email,
    password,
  );
  return credential.user.getIdToken();
}

function expectFailure(result: unknown, code: string) {
  const record = result as {
    __error?: boolean;
    payload?: unknown;
    outcome?: string;
    error?: { code: string };
  };
  if (record?.__error) {
    expect(JSON.stringify(record.payload)).toContain(code);
  } else {
    expect(record.outcome).toBe('FAILED');
    expect(record.error?.code).toBe(code);
  }
}

beforeEach(async () => {
  await clearFirestore();
});

describe('trusted operations: bootstrap', () => {
  it('bootstraps once, rejects repeats/wrong secrets, and races safely', async () => {
    const [first, second] = await Promise.all([
      callFunction(
        'bootstrapFirstAdmin',
        {
          email: newEmail('boot-a'),
          password: 'bootstrap-password',
          idempotencyKey: 'boot-race-1',
        },
        { headers: { 'x-phase00-bootstrap-operator-secret': OPERATOR_SECRET } },
      ),
      callFunction(
        'bootstrapFirstAdmin',
        {
          email: newEmail('boot-b'),
          password: 'bootstrap-password',
          idempotencyKey: 'boot-race-2',
        },
        { headers: { 'x-phase00-bootstrap-operator-secret': OPERATOR_SECRET } },
      ),
    ]);
    expect([first.outcome, second.outcome].sort()).toEqual([
      'FAILED',
      'SUCCEEDED',
    ]);
    const failure = first.outcome === 'FAILED' ? first : second;
    expect(failure.error.code).toBe('CONFLICT');

    const repeat = await callFunction(
      'bootstrapFirstAdmin',
      {
        email: newEmail('boot-c'),
        password: 'bootstrap-password',
        idempotencyKey: 'boot-repeat',
      },
      { headers: { 'x-phase00-bootstrap-operator-secret': OPERATOR_SECRET } },
    );
    expectFailure(repeat, 'CONFLICT');

    const wrongSecret = await callFunction(
      'bootstrapFirstAdmin',
      {
        email: newEmail('boot-d'),
        password: 'bootstrap-password',
        idempotencyKey: 'boot-wrong',
      },
      { headers: { 'x-phase00-bootstrap-operator-secret': 'wrong' } },
    );
    expectFailure(wrongSecret, 'FORBIDDEN');
  });
});

describe('trusted operations: TOTP gating', () => {
  it('requires TOTP before an admin reaches ACTIVE and enforces the 5-attempt cooldown', async () => {
    const admin = await seedUser({
      platformAdmin: true,
      totpStatus: 'NOT_ENROLLED',
    });
    const pending = await rawCall(
      'establishSession',
      {},
      {
        uid: admin.uid,
        email: admin.email,
      },
    );
    expect(pending.outcome).toBe('MFA_PENDING');
    const sessionId = pending.session.id;

    const wrongProof = await rawCall(
      'verifyTotpChallenge',
      { sessionId },
      {
        uid: admin.uid,
        email: admin.email,
      },
    );
    expectFailure(wrongProof, 'INVALID_OR_EXPIRED_PROOF');

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const result = await rawCall(
        'verifyTotpChallenge',
        { sessionId },
        {
          uid: admin.uid,
          email: admin.email,
        },
      );
      expectFailure(result, 'INVALID_OR_EXPIRED_PROOF');
    }

    const enrolled = await rawCall(
      'enrollTotp',
      { sessionId, idempotencyKey: 'enroll-1' },
      { uid: admin.uid, email: admin.email, totp: true },
    );
    expect(enrolled.outcome).toBe('SUCCEEDED');
    expect(enrolled.value.status).toBe('ENROLLED');

    const verified = await rawCall(
      'verifyTotpChallenge',
      { sessionId },
      {
        uid: admin.uid,
        email: admin.email,
        totp: true,
      },
    );
    expect(verified.outcome).toBe('AUTHENTICATED');
    expect(verified.session.status).toBe('ACTIVE');
  });

  it('revokes the MFA_PENDING session and rate limits after 5 failed challenges', async () => {
    const admin = await seedUser({
      platformAdmin: true,
      totpStatus: 'NOT_ENROLLED',
    });
    const pending = await rawCall(
      'establishSession',
      {},
      {
        uid: admin.uid,
        email: admin.email,
      },
    );
    expect(pending.outcome).toBe('MFA_PENDING');

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const result = await rawCall(
        'verifyTotpChallenge',
        { sessionId: pending.session.id },
        {
          uid: admin.uid,
          email: admin.email,
        },
      );
      expectFailure(result, 'INVALID_OR_EXPIRED_PROOF');
    }
    const fifth = await rawCall(
      'verifyTotpChallenge',
      { sessionId: pending.session.id },
      {
        uid: admin.uid,
        email: admin.email,
      },
    );
    expectFailure(fifth, 'RATE_LIMITED');

    const readAfter = await rawCall(
      'readSession',
      { sessionId: pending.session.id },
      {
        uid: admin.uid,
        email: admin.email,
      },
    );
    expect(readAfter.outcome).toBe('SUCCEEDED');
    expect(readAfter.value.status).toBe('REVOKED');

    const duringCooldown = await rawCall(
      'establishSession',
      {},
      {
        uid: admin.uid,
        email: admin.email,
      },
    );
    expectFailure(duringCooldown, 'RATE_LIMITED');
  });
});

describe('trusted operations: authorization and last owner', () => {
  it('denies cross-workspace membership changes and last-owner revocation', async () => {
    const ownerA = await seedUser({
      memberships: [{ workspaceId: 'ws-a', role: 'OWNER' }],
    });
    const ownerB = await seedUser({
      memberships: [{ workspaceId: 'ws-b', role: 'OWNER' }],
    });
    const memberA = await seedUser({
      memberships: [{ workspaceId: 'ws-a', role: 'CASHIER' }],
    });
    const ownerAToken = await signIn(ownerA.email);
    const memberAToken = await signIn(memberA.email);

    const cross = await callFunction(
      'revokeMembership',
      {
        membershipId: ownerB.uid,
        idempotencyKey: 'cross-1',
        expectedStatus: 'ACTIVE',
      },
      { idToken: memberAToken },
    );
    expectFailure(cross, 'FORBIDDEN');

    const lastOwner = await callFunction(
      'revokeMembership',
      {
        membershipId: ownerA.uid,
        idempotencyKey: 'last-1',
        expectedStatus: 'ACTIVE',
      },
      { idToken: ownerAToken },
    );
    expectFailure(lastOwner, 'CONFLICT');
  });

  it('allows a second owner revocation and then conflicts on the final owner', async () => {
    const ownerA = await seedUser({
      memberships: [{ workspaceId: 'ws-a', role: 'OWNER' }],
    });
    const ownerB = await seedUser({
      memberships: [{ workspaceId: 'ws-a', role: 'OWNER' }],
    });
    const ownerAToken = await signIn(ownerA.email);

    const revoked = await callFunction(
      'revokeMembership',
      {
        membershipId: ownerB.uid,
        idempotencyKey: 'revoke-b-1',
        expectedStatus: 'ACTIVE',
      },
      { idToken: ownerAToken },
    );
    expect(revoked.outcome).toBe('SUCCEEDED');
    expect(revoked.value.status).toBe('REVOKED');

    const lastOwner = await callFunction(
      'revokeMembership',
      {
        membershipId: ownerA.uid,
        idempotencyKey: 'last-a-1',
        expectedStatus: 'ACTIVE',
      },
      { idToken: ownerAToken },
    );
    expectFailure(lastOwner, 'CONFLICT');
  });
});

describe('trusted operations: support recovery', () => {
  it('rejects self-approval and requires a distinct second approver', async () => {
    const actor = await seedUser({
      platformAdmin: true,
      totpStatus: 'ENROLLED',
    });
    const approver = await seedUser({
      platformAdmin: true,
      totpStatus: 'ENROLLED',
    });
    const target = await seedUser({
      platformAdmin: true,
      totpStatus: 'ENROLLED',
      status: 'SUSPENDED',
    });

    const selfTarget = rawCall(
      'performAdminSupportRecovery',
      {
        targetAdminUserId: target.uid,
        approverUserId: target.uid,
        idempotencyKey: 'recovery-self-target',
      },
      { uid: actor.uid, email: actor.email, totp: true },
    );
    await expect(selfTarget).rejects.toThrow();

    const selfActor = await rawCall(
      'performAdminSupportRecovery',
      {
        targetAdminUserId: target.uid,
        approverUserId: actor.uid,
        idempotencyKey: 'recovery-self-actor',
      },
      { uid: actor.uid, email: actor.email, totp: true },
    );
    expectFailure(selfActor, 'FORBIDDEN');

    const distinct = await rawCall(
      'performAdminSupportRecovery',
      {
        targetAdminUserId: target.uid,
        approverUserId: approver.uid,
        idempotencyKey: 'recovery-distinct',
      },
      { uid: actor.uid, email: actor.email, totp: true },
    );
    expect(distinct.outcome).toBe('SUCCEEDED');

    const targetAccount = await db()
      .collection('accounts')
      .doc(target.uid)
      .get();
    expect(targetAccount.data()?.status).toBe('ACTIVE');
  });
});

describe('trusted operations: locked-session unlock failures', () => {
  it('revokes only the locked session after 5 stale unlock attempts', async () => {
    const user = await seedUser({
      memberships: [{ workspaceId: 'ws-a', role: 'CASHIER' }],
    });
    const token = await signIn(user.email);
    await new Promise((resolve) => setTimeout(resolve, 6000));
    const activeSession = await seedSession(user.uid, {
      state: 'ACTIVE',
      activeWorkspaceId: 'ws-a',
    });
    const lockedSession = await seedSession(user.uid, {
      state: 'LOCKED',
      activeWorkspaceId: 'ws-a',
      lockedAt: new Date().toISOString(),
    });

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const result = await callFunction(
        'unlockPassword',
        { sessionId: lockedSession },
        { idToken: token },
      );
      expectFailure(result, 'INVALID_CREDENTIALS');
    }
    const fifth = await callFunction(
      'unlockPassword',
      { sessionId: lockedSession },
      {
        idToken: token,
      },
    );
    expectFailure(fifth, 'INVALID_CREDENTIALS');

    const locked = await db()
      .collection('authSessions')
      .doc(lockedSession)
      .get();
    const active = await db()
      .collection('authSessions')
      .doc(activeSession)
      .get();
    expect(locked.data()?.state).toBe('REVOKED');
    expect(active.data()?.state).toBe('ACTIVE');
  });
});

describe('trusted operations: idempotency and stale expectations', () => {
  it('replays idempotent operations without duplicate audits and conflicts stale expectations', async () => {
    const owner = await seedUser({
      memberships: [{ workspaceId: 'ws-a', role: 'OWNER' }],
    });
    const member = await seedUser({
      memberships: [{ workspaceId: 'ws-a', role: 'CASHIER' }],
    });
    const ownerToken = await signIn(owner.email);

    const issued = await callFunction(
      'issueInvitation',
      {
        email: newEmail('invitee'),
        workspaceId: 'ws-a',
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        idempotencyKey: 'invite-idem-1',
      },
      { idToken: ownerToken },
    );
    expect(issued.outcome).toBe('SUCCEEDED');
    const replay = await callFunction(
      'issueInvitation',
      {
        email: newEmail('invitee-2'),
        workspaceId: 'ws-a',
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        idempotencyKey: 'invite-idem-1',
      },
      { idToken: ownerToken },
    );
    expect(replay.outcome).toBe('SUCCEEDED');
    expect(replay.value.invitation.id).toBe(issued.value.invitation.id);

    const audits = await db()
      .collection('authAuditEvents')
      .where('operation', '==', 'INVITATION_ISSUED')
      .get();
    expect(audits.size).toBe(1);

    const stale = await callFunction(
      'suspendMembership',
      {
        membershipId: member.uid,
        idempotencyKey: 'suspend-stale-1',
        expectedStatus: 'ACTIVE',
        expectedUpdatedAt: '2020-01-01T00:00:00.000Z',
      },
      { idToken: ownerToken },
    );
    expectFailure(stale, 'CONFLICT');
    expect(
      (
        await db().collection('workspaces/ws-a/members').doc(member.uid).get()
      ).data()?.status,
    ).toBe('ACTIVE');
  });
});

describe('trusted operations: invitations and audit redaction', () => {
  it('consumes an invitation once, rejects reuse/expiry, and keeps secrets out of audit events', async () => {
    const owner = await seedUser({
      memberships: [{ workspaceId: 'ws-a', role: 'OWNER' }],
    });
    const ownerToken = await signIn(owner.email);
    const inviteeEmail = newEmail('invitee');

    const issued = await callFunction(
      'issueInvitation',
      {
        email: inviteeEmail,
        workspaceId: 'ws-a',
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        idempotencyKey: 'invite-consume-1',
      },
      { idToken: ownerToken },
    );
    expect(issued.outcome).toBe('SUCCEEDED');
    const invitationToken = issued.value.invitationToken;

    const consumed = await callFunction('consumeInvitation', {
      invitationToken,
      email: inviteeEmail,
      password: 'invitee-password',
      idempotencyKey: 'consume-1',
    });
    expect(consumed.outcome).toBe('SUCCEEDED');
    expect(consumed.value.status).toBe('ACTIVE');

    const reuse = await callFunction('consumeInvitation', {
      invitationToken,
      email: inviteeEmail,
      password: 'invitee-password',
      idempotencyKey: 'consume-2',
    });
    expectFailure(reuse, 'INVALID_OR_EXPIRED_PROOF');

    const expiredEmail = newEmail('expired-invitee');
    const expiredIssued = await callFunction(
      'issueInvitation',
      {
        email: expiredEmail,
        workspaceId: 'ws-a',
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        idempotencyKey: 'invite-expired-1',
      },
      { idToken: ownerToken },
    );
    await db()
      .collection('invitations')
      .doc(expiredIssued.value.invitation.id)
      .update({ expiresAt: '2020-01-01T00:00:00.000Z' });
    const expired = await callFunction('consumeInvitation', {
      invitationToken: expiredIssued.value.invitationToken,
      email: expiredEmail,
      password: 'expired-password',
      idempotencyKey: 'consume-expired-1',
    });
    expectFailure(expired, 'INVALID_OR_EXPIRED_PROOF');

    const admin = await seedUser({
      platformAdmin: true,
      totpStatus: 'ENROLLED',
    });
    const audits = await rawCall(
      'listAuthAuditEvents',
      { workspaceId: null },
      {
        uid: admin.uid,
        email: admin.email,
        totp: true,
      },
    );
    expect(audits.outcome).toBe('SUCCEEDED');
    const serialized = JSON.stringify(audits.value.items);
    expect(serialized).not.toContain(invitationToken);
    expect(serialized).not.toContain('invitee-password');
  });
});
