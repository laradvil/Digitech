import { readFileSync } from 'node:fs';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
  type TokenOptions,
} from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const RULES_PATH = new URL('./firestore.rules', import.meta.url);
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;

const TOTP_TOKEN = {
  firebase: {
    sign_in_provider: 'password',
    sign_in_second_factor: 'totp',
  },
} as unknown as TokenOptions;

const WRONG_FACTOR_TOKEN = {
  firebase: {
    sign_in_provider: 'password',
    sign_in_second_factor: 'sms',
  },
} as unknown as TokenOptions;

type AccountSeed = {
  platformAdmin: boolean;
  status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED' | 'REVOKED';
  totpStatus: 'ENROLLED' | 'NOT_ENROLLED';
};

type MembershipSeed = {
  role: 'OWNER' | 'CASHIER';
  status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
};

type TestFirestore = ReturnType<RulesTestContext['firestore']>;

let testEnv: RulesTestEnvironment;

const asUser = (uid: string, token?: TokenOptions): RulesTestContext =>
  testEnv.authenticatedContext(uid, token);

const seedData = async (db: TestFirestore): Promise<void> => {
  const accounts: Record<string, AccountSeed> = {
    ownerA: { platformAdmin: false, status: 'ACTIVE', totpStatus: 'ENROLLED' },
    memberA: { platformAdmin: false, status: 'ACTIVE', totpStatus: 'ENROLLED' },
    ownerB: { platformAdmin: false, status: 'ACTIVE', totpStatus: 'ENROLLED' },
    memberB: { platformAdmin: false, status: 'ACTIVE', totpStatus: 'ENROLLED' },
    adminEnrolled: {
      platformAdmin: true,
      status: 'ACTIVE',
      totpStatus: 'ENROLLED',
    },
    adminNotEnrolled: {
      platformAdmin: true,
      status: 'ACTIVE',
      totpStatus: 'NOT_ENROLLED',
    },
    adminSuspended: {
      platformAdmin: true,
      status: 'SUSPENDED',
      totpStatus: 'ENROLLED',
    },
    adminNotPlatform: {
      platformAdmin: false,
      status: 'ACTIVE',
      totpStatus: 'ENROLLED',
    },
    adminWrongFactor: {
      platformAdmin: true,
      status: 'ACTIVE',
      totpStatus: 'ENROLLED',
    },
  };

  for (const [uid, account] of Object.entries(accounts)) {
    await db.doc(`accounts/${uid}`).set(account);
  }

  const workspaceMembers: Record<string, Record<string, MembershipSeed>> = {
    'ws-a': {
      ownerA: { role: 'OWNER', status: 'ACTIVE' },
      memberA: { role: 'CASHIER', status: 'ACTIVE' },
    },
    'ws-b': {
      ownerB: { role: 'OWNER', status: 'ACTIVE' },
      memberB: { role: 'CASHIER', status: 'ACTIVE' },
    },
  };

  for (const [workspaceId, members] of Object.entries(workspaceMembers)) {
    await db.doc(`workspaces/${workspaceId}`).set({
      name: workspaceId,
      onboardingStatus: 'ACTIVE',
    });
    for (const [uid, membership] of Object.entries(members)) {
      await db.doc(`workspaces/${workspaceId}/members/${uid}`).set(membership);
    }
  }

  await db.doc('invitations/inv-a').set({
    workspaceId: 'ws-a',
    email: 'invite-a@example.test',
    status: 'PENDING',
  });
  await db.doc('invitations/inv-b').set({
    workspaceId: 'ws-b',
    email: 'invite-b@example.test',
    status: 'PENDING',
  });

  const now = new Date();
  await db.doc('authSessions/session-a').set({
    uid: 'ownerA',
    state: 'ACTIVE',
    issuedAt: now,
    expiresAt: now,
    lastActivityAt: now,
  });
  await db.doc('authSessions/session-memberA').set({
    uid: 'memberA',
    state: 'ACTIVE',
    issuedAt: now,
    expiresAt: now,
    lastActivityAt: now,
  });
  await db.doc('authSessions/session-b').set({
    uid: 'memberB',
    state: 'ACTIVE',
    issuedAt: now,
    expiresAt: now,
    lastActivityAt: now,
  });

  await db.doc('authAuditEvents/audit-a').set({
    workspaceId: 'ws-a',
    actor: { userId: 'ownerA' },
    operation: 'TEST_OPERATION',
    target: 'target-a',
    serverTimestamp: now,
  });
  await db.doc('authAuditEvents/audit-b').set({
    workspaceId: 'ws-b',
    actor: { userId: 'ownerB' },
    operation: 'TEST_OPERATION',
    target: 'target-b',
    serverTimestamp: now,
  });
};

const readDoc = (context: RulesTestContext, path: string) =>
  context.firestore().doc(path).get();

const readWorkspace = (context: RulesTestContext, workspaceId: string) =>
  readDoc(context, `workspaces/${workspaceId}`);

const readMembership = (
  context: RulesTestContext,
  workspaceId: string,
  uid: string,
) => readDoc(context, `workspaces/${workspaceId}/members/${uid}`);

const queryScoped = (
  context: RulesTestContext,
  collectionPath: string,
  workspaceId: string,
) =>
  context
    .firestore()
    .collection(collectionPath)
    .where('workspaceId', '==', workspaceId)
    .get();

const queryUnscoped = (context: RulesTestContext, collectionPath: string) =>
  context.firestore().collection(collectionPath).get();

const writeDenialAttempts = (
  context: RulesTestContext,
): Array<Promise<unknown>> => {
  const db = context.firestore();
  return [
    db.doc('accounts/ownerA').set({
      platformAdmin: false,
      status: 'ACTIVE',
      totpStatus: 'ENROLLED',
    }),
    db.doc('accounts/new-account').set({
      platformAdmin: false,
      status: 'PENDING_ACTIVATION',
      totpStatus: 'NOT_ENROLLED',
    }),
    db.doc('accounts/ownerA').update({ status: 'DISABLED' }),
    db.doc('accounts/ownerA').delete(),
    db.doc('workspaces/ws-a').set({
      name: 'ws-a',
      onboardingStatus: 'ACTIVE',
    }),
    db.doc('workspaces/ws-a').update({ onboardingStatus: 'PENDING' }),
    db.doc('workspaces/ws-a/members/memberA').set({
      role: 'OWNER',
      status: 'ACTIVE',
    }),
    db.doc('workspaces/ws-a/members/memberA').update({ role: 'OWNER' }),
    db.doc('invitations/inv-a').set({
      workspaceId: 'ws-a',
      status: 'CONSUMED',
    }),
    db.doc('invitations/inv-a').update({ status: 'REVOKED' }),
    db.doc('authSessions/session-a').set({
      uid: 'ownerA',
      state: 'REVOKED',
    }),
    db.doc('authSessions/session-a').update({ state: 'REVOKED' }),
    db.doc('authAuditEvents/audit-a').set({
      workspaceId: 'ws-a',
      operation: 'TEST_OPERATION',
    }),
    db.doc('authAuditEvents/audit-a').update({ operation: 'HACKED' }),
    db.doc('authIdempotency/key-1').set({
      operation: 'TEST',
      key: 'key-1',
    }),
    db.doc('authRateLimits/bucket-1').set({ count: 1 }),
    db.doc('system/bootstrap').set({ status: 'COMPLETED' }),
  ];
};

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-phase00',
    firestore: {
      rules: readFileSync(RULES_PATH, 'utf8'),
      host: FIRESTORE_HOST,
      port: FIRESTORE_PORT,
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await seedData(context.firestore());
  });
});

describe('Firestore rules: allowed reads', () => {
  it('allows an account owner to read their own account', async () => {
    await assertSucceeds(readDoc(asUser('ownerA'), 'accounts/ownerA'));
  });

  it('allows an active member to read their workspace and membership', async () => {
    const user = asUser('memberA');
    await assertSucceeds(readWorkspace(user, 'ws-a'));
    await assertSucceeds(readMembership(user, 'ws-a', 'memberA'));
  });

  it('allows a workspace owner to read another member membership', async () => {
    const user = asUser('ownerA');
    await assertSucceeds(readMembership(user, 'ws-a', 'memberA'));
  });

  it('allows a workspace owner to read invitations and audit events scoped to their workspace', async () => {
    const user = asUser('ownerA');
    await assertSucceeds(readDoc(user, 'invitations/inv-a'));
    await assertSucceeds(readDoc(user, 'authAuditEvents/audit-a'));
    await assertSucceeds(queryScoped(user, 'invitations', 'ws-a'));
    await assertSucceeds(queryScoped(user, 'authAuditEvents', 'ws-a'));
  });

  it('allows a session owner to read their own session', async () => {
    await assertSucceeds(readDoc(asUser('ownerA'), 'authSessions/session-a'));
    await assertSucceeds(
      readDoc(asUser('memberA'), 'authSessions/session-memberA'),
    );
  });

  it('allows an active TOTP admin to read across workspaces', async () => {
    const admin = asUser('adminEnrolled', TOTP_TOKEN);
    await assertSucceeds(readWorkspace(admin, 'ws-b'));
    await assertSucceeds(readMembership(admin, 'ws-b', 'memberB'));
    await assertSucceeds(readDoc(admin, 'invitations/inv-b'));
    await assertSucceeds(readDoc(admin, 'authAuditEvents/audit-b'));
    await assertSucceeds(readDoc(admin, 'accounts/memberB'));
    await assertSucceeds(readDoc(admin, 'authSessions/session-b'));
  });
});

describe('Firestore rules: cross-workspace and tenant denials', () => {
  it('denies a member reading another workspace, membership, invitation, audit event, account, and session', async () => {
    const user = asUser('memberA');
    await assertFails(readWorkspace(user, 'ws-b'));
    await assertFails(readMembership(user, 'ws-b', 'memberB'));
    await assertFails(readDoc(user, 'invitations/inv-b'));
    await assertFails(readDoc(user, 'authAuditEvents/audit-b'));
    await assertFails(readDoc(user, 'accounts/ownerB'));
    await assertFails(readDoc(user, 'authSessions/session-b'));
  });

  it('denies a member querying invitations and audit events without a workspace constraint', async () => {
    const user = asUser('memberA');
    await assertFails(queryUnscoped(user, 'invitations'));
    await assertFails(queryUnscoped(user, 'authAuditEvents'));
  });

  it('denies a member querying another workspace invitations and audit events', async () => {
    const user = asUser('memberA');
    await assertFails(queryScoped(user, 'invitations', 'ws-b'));
    await assertFails(queryScoped(user, 'authAuditEvents', 'ws-b'));
  });

  it('denies a workspace owner querying another workspace invitations and audit events', async () => {
    const user = asUser('ownerA');
    await assertFails(queryScoped(user, 'invitations', 'ws-b'));
    await assertFails(queryScoped(user, 'authAuditEvents', 'ws-b'));
  });

  it('denies a non-owner member reading another member membership', async () => {
    await assertFails(readMembership(asUser('memberA'), 'ws-a', 'ownerA'));
  });

  it('denies unauthenticated reads of auth collections', async () => {
    const user = testEnv.unauthenticatedContext();
    await assertFails(readDoc(user, 'accounts/ownerA'));
    await assertFails(readWorkspace(user, 'ws-a'));
    await assertFails(readMembership(user, 'ws-a', 'memberA'));
    await assertFails(readDoc(user, 'invitations/inv-a'));
    await assertFails(readDoc(user, 'authAuditEvents/audit-a'));
    await assertFails(readDoc(user, 'authSessions/session-a'));
  });
});

describe('Firestore rules: TOTP-gated platform ADMIN denials', () => {
  it('denies an admin without the TOTP second-factor claim', async () => {
    const admin = asUser('adminEnrolled');
    await assertFails(readWorkspace(admin, 'ws-b'));
    await assertFails(readDoc(admin, 'accounts/memberB'));
  });

  it('denies an admin with a non-TOTP second-factor claim', async () => {
    const admin = asUser('adminWrongFactor', WRONG_FACTOR_TOKEN);
    await assertFails(readWorkspace(admin, 'ws-b'));
    await assertFails(readDoc(admin, 'accounts/memberB'));
  });

  it('denies an admin account that is not TOTP-enrolled', async () => {
    const admin = asUser('adminNotEnrolled', TOTP_TOKEN);
    await assertFails(readWorkspace(admin, 'ws-b'));
    await assertFails(readDoc(admin, 'accounts/memberB'));
  });

  it('denies a suspended admin account even with TOTP', async () => {
    const admin = asUser('adminSuspended', TOTP_TOKEN);
    await assertFails(readWorkspace(admin, 'ws-b'));
    await assertFails(readDoc(admin, 'accounts/memberB'));
  });

  it('denies a non-platform-admin account even with TOTP', async () => {
    const admin = asUser('adminNotPlatform', TOTP_TOKEN);
    await assertFails(readWorkspace(admin, 'ws-b'));
    await assertFails(readDoc(admin, 'accounts/memberB'));
  });

  it('denies unauthenticated admin reads', async () => {
    const user = testEnv.unauthenticatedContext();
    await assertFails(readWorkspace(user, 'ws-b'));
    await assertFails(readDoc(user, 'accounts/adminEnrolled'));
  });
});

describe('Firestore rules: client write denials', () => {
  it('denies all client writes to auth collections for a workspace member', async () => {
    await Promise.all(
      writeDenialAttempts(asUser('memberA')).map((attempt) =>
        assertFails(attempt),
      ),
    );
  });

  it('denies all client writes to auth collections for an active TOTP admin', async () => {
    await Promise.all(
      writeDenialAttempts(asUser('adminEnrolled', TOTP_TOKEN)).map((attempt) =>
        assertFails(attempt),
      ),
    );
  });

  it('denies client writes for unauthenticated callers', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(db.doc('accounts/ownerA').set({ status: 'ACTIVE' }));
    await assertFails(db.doc('workspaces/ws-a').set({ name: 'hacked' }));
    await assertFails(db.doc('system/bootstrap').set({ status: 'COMPLETED' }));
  });

  it('denies reads of system/bootstrap and server-only collections', async () => {
    const admin = asUser('adminEnrolled', TOTP_TOKEN);
    await assertFails(readDoc(admin, 'system/bootstrap'));
    await assertFails(readDoc(admin, 'authIdempotency/key-1'));
    await assertFails(readDoc(admin, 'authRateLimits/bucket-1'));
  });
});

describe('Firestore rules: default deny', () => {
  it('denies reads and writes outside the auth collections', async () => {
    const db = asUser('memberA').firestore();
    await assertFails(db.doc('public/secret').get());
    await assertFails(db.doc('public/secret').set({ value: 'x' }));
  });
});
