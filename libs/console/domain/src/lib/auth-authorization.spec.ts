import { describe, expect, it } from 'vitest';

import {
  authorizeAuthAction,
  evaluateStateExpectation,
  isLastActiveOwner,
  resolveTrustedActor,
} from './auth-authorization';
import type {
  AuthAuthorizationAction,
  AuthAuthorizationRequest,
  AuthStateExpectation,
} from './auth-authorization';
import {
  ActorRefSchema,
  WorkspaceMembershipSchema,
  type ActorContext,
  type ActorRef,
  type WorkspaceMembership,
} from './schemas/auth-identity';
import {
  BootstrapFirstAdminOperationInputSchema,
  ChangePasswordOperationInputSchema,
  EnrollTotpOperationInputSchema,
  IdempotencyKeySchema,
  IssueInvitationOperationInputSchema,
  RecoverAdminSupportOperationInputSchema,
  RevokeMembershipOperationInputSchema,
  RevokeSessionOperationInputSchema,
  SuspendMembershipOperationInputSchema,
  TransferWorkspaceAccessOperationInputSchema,
  UpdateWorkspaceTransferPermissionOperationInputSchema,
  makeAuthOperationResultSchema,
} from './schemas/auth-operation';
import { AcceptedOperationSchema } from './schemas/auth-operation';
import {
  ActiveSessionStateSchema,
  ExpiredSessionStateSchema,
  LockedSessionStateSchema,
  MfaPendingSessionStateSchema,
  RevokedSessionStateSchema,
  UnauthenticatedSessionStateSchema,
  type AuthSessionState,
} from './schemas/auth-session';

const ISO = '2026-01-01T00:00:00+00:00';
const LATER_ISO = '2026-01-02T00:00:00+00:00';

const workspaceActor = (
  overrides: Partial<Extract<ActorRef, { scope: 'WORKSPACE' }>> = {},
): ActorRef =>
  ActorRefSchema.parse({
    scope: 'WORKSPACE',
    userId: 'user-1',
    email: 'owner@example.com',
    workspaceId: 'ws-1',
    workspaceRole: 'OWNER',
    ...overrides,
  });

const globalActor = (
  overrides: Partial<Extract<ActorRef, { scope: 'GLOBAL' }>> = {},
): ActorRef =>
  ActorRefSchema.parse({
    scope: 'GLOBAL',
    userId: 'admin-1',
    email: 'admin@example.com',
    platformRole: 'ADMIN',
    ...overrides,
  });

const membership = (
  overrides: Partial<WorkspaceMembership> = {},
): WorkspaceMembership =>
  WorkspaceMembershipSchema.parse({
    id: 'mem-1',
    userId: 'user-1',
    workspaceId: 'ws-1',
    role: 'CASHIER',
    status: 'ACTIVE',
    joinedAt: ISO,
    createdAt: ISO,
    updatedAt: ISO,
    ...overrides,
  });

const activeSession = (
  actor: ActorRef = workspaceActor(),
  activeWorkspaceId: 'ws-1' | 'ws-2' | null = 'ws-1',
): AuthSessionState =>
  ActiveSessionStateSchema.parse({
    status: 'ACTIVE',
    id: 'session-1',
    actor,
    activeWorkspaceId,
    authenticatedAt: ISO,
    expiresAt: LATER_ISO,
    lastActivityAt: ISO,
  });

const mfaPendingSession = (): AuthSessionState =>
  MfaPendingSessionStateSchema.parse({
    status: 'MFA_PENDING',
    id: 'session-1',
    userId: 'user-1',
    email: 'admin@example.com',
    authenticatedAt: ISO,
    mfaChallengeExpiresAt: LATER_ISO,
  });

const lockedSession = (actor: ActorRef = workspaceActor()): AuthSessionState =>
  LockedSessionStateSchema.parse({
    status: 'LOCKED',
    id: 'session-1',
    actor,
    activeWorkspaceId: 'ws-1',
    authenticatedAt: ISO,
    expiresAt: LATER_ISO,
    lastActivityAt: ISO,
    lockedAt: ISO,
  });

const expiredSession = (): AuthSessionState =>
  ExpiredSessionStateSchema.parse({
    status: 'EXPIRED',
    id: 'session-1',
    userId: 'user-1',
    email: 'owner@example.com',
    authenticatedAt: ISO,
    expiresAt: LATER_ISO,
  });

const revokedSession = (): AuthSessionState =>
  RevokedSessionStateSchema.parse({
    status: 'REVOKED',
    id: 'session-1',
    userId: 'user-1',
    email: 'owner@example.com',
    authenticatedAt: ISO,
    expiresAt: LATER_ISO,
  });

const authRequest = (
  overrides: Partial<AuthAuthorizationRequest> & {
    actorContext: ActorContext;
    action: AuthAuthorizationAction;
  },
): AuthAuthorizationRequest => ({
  targetWorkspaceId: 'ws-1',
  targetMembership: null,
  targetUserId: undefined,
  targetRole: undefined,
  activeOwnerCount: undefined,
  workspaceTransfersAllowed: undefined,
  approverUserId: null,
  ...overrides,
});

const actorContext = (
  actor: ActorRef,
  activeWorkspaceId: 'ws-1' | 'ws-2' | null = 'ws-1',
): ActorContext => ({ actor, activeWorkspaceId });

describe('resolveTrustedActor', () => {
  it('resolves an active workspace actor with an active membership', () => {
    const result = resolveTrustedActor({
      session: activeSession(workspaceActor()),
      accountStatus: 'ACTIVE',
      memberships: [membership({ role: 'OWNER' })],
      requestedActiveWorkspaceId: 'ws-1',
    });

    expect(result.outcome).toBe('RESOLVED');
    if (result.outcome !== 'RESOLVED') {
      return;
    }
    expect(result.context.activeWorkspaceId).toBe('ws-1');
    expect(result.membership?.userId).toBe('user-1');
  });

  it('denies a workspace actor requesting another workspace', () => {
    const result = resolveTrustedActor({
      session: activeSession(workspaceActor()),
      accountStatus: 'ACTIVE',
      memberships: [membership({ role: 'OWNER' })],
      requestedActiveWorkspaceId: 'ws-2',
    });

    expect(result).toEqual({ outcome: 'FAILED', error: { code: 'FORBIDDEN' } });
  });

  it('denies a workspace actor whose membership is suspended or missing', () => {
    for (const entry of [
      membership({ status: 'SUSPENDED' }),
      membership({ status: 'REVOKED' }),
    ]) {
      expect(
        resolveTrustedActor({
          session: activeSession(workspaceActor()),
          accountStatus: 'ACTIVE',
          memberships: [entry],
        }).outcome,
      ).toBe('FAILED');
    }

    expect(
      resolveTrustedActor({
        session: activeSession(workspaceActor()),
        accountStatus: 'ACTIVE',
        memberships: [],
      }).outcome,
    ).toBe('FAILED');
  });

  it('allows a global admin to select any workspace context, with or without membership', () => {
    const withMembership = resolveTrustedActor({
      session: activeSession(globalActor()),
      accountStatus: 'ACTIVE',
      memberships: [membership({ userId: 'admin-1', workspaceId: 'ws-2' })],
      requestedActiveWorkspaceId: 'ws-2',
    });
    expect(withMembership.outcome).toBe('RESOLVED');

    const withoutMembership = resolveTrustedActor({
      session: activeSession(globalActor()),
      accountStatus: 'ACTIVE',
      memberships: [],
      requestedActiveWorkspaceId: 'ws-2',
    });
    expect(withoutMembership.outcome).toBe('RESOLVED');
    if (withoutMembership.outcome !== 'RESOLVED') {
      return;
    }
    expect(withoutMembership.membership).toBeNull();
  });

  it.each([
    [
      'UNAUTHENTICATED',
      UnauthenticatedSessionStateSchema.parse({ status: 'UNAUTHENTICATED' }),
    ],
    ['MFA_PENDING', mfaPendingSession()],
    ['LOCKED', lockedSession()],
    ['EXPIRED', expiredSession()],
    ['REVOKED', revokedSession()],
  ] as const)('rejects a %s session', (_label, session) => {
    const result = resolveTrustedActor({
      session,
      accountStatus: 'ACTIVE',
      memberships: [membership()],
    });

    expect(result.outcome).toBe('FAILED');
    if (result.outcome === 'FAILED') {
      expect([
        'UNAUTHENTICATED',
        'SESSION_LOCKED',
        'SESSION_EXPIRED',
        'SESSION_REVOKED',
      ]).toContain(result.error.code);
    }
  });

  it('rejects non-active accounts without leaking account status', () => {
    for (const accountStatus of [
      'SUSPENDED',
      'DISABLED',
      'REVOKED',
      'DELETED',
    ] as const) {
      expect(
        resolveTrustedActor({
          session: activeSession(),
          accountStatus,
          memberships: [membership()],
        }),
      ).toEqual({ outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } });
    }

    expect(
      resolveTrustedActor({
        session: activeSession(),
        accountStatus: 'PENDING_ACTIVATION',
        memberships: [membership()],
      }),
    ).toEqual({ outcome: 'FAILED', error: { code: 'UNAUTHENTICATED' } });
  });
});

describe('authorizeAuthAction', () => {
  it('denies cashiers by default except revoking their own session', () => {
    const cashier = workspaceActor({ workspaceRole: 'CASHIER' });
    const context = actorContext(cashier);

    for (const action of [
      'PLATFORM_ADMIN_WRITE',
      'INITIATE_PASSWORD_RESET',
      'REVOKE_ACCOUNT_ACCESS',
      'RECOVER_LAST_OWNER',
      'ADMIN_SUPPORT_RECOVERY',
      'INVITE_WORKSPACE_MEMBER',
      'SUSPEND_WORKSPACE_MEMBER',
      'REVOKE_WORKSPACE_MEMBER',
      'ASSIGN_WORKSPACE_ROLE',
      'TRANSFER_WORKSPACE_ACCESS',
      'UPDATE_TRANSFER_PERMISSION',
    ] as AuthAuthorizationAction[]) {
      expect(
        authorizeAuthAction(
          authRequest({
            actorContext: context,
            action,
            targetMembership: membership(),
          }),
        ),
      ).toEqual(expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }));
    }

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'REVOKE_SESSION',
          targetUserId: 'user-1',
        }),
      ),
    ).toEqual({ allowed: true, auditRequired: false });
  });

  it('allows a workspace owner to manage its own workspace and denies other workspaces', () => {
    const context = actorContext(workspaceActor());
    const target = membership({ userId: 'user-2', role: 'CASHIER' });

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'INVITE_WORKSPACE_MEMBER',
          targetMembership: target,
        }),
      ).allowed,
    ).toBe(true);
    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'SUSPEND_WORKSPACE_MEMBER',
          targetMembership: target,
          activeOwnerCount: 2,
        }),
      ).allowed,
    ).toBe(true);
    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'ASSIGN_WORKSPACE_ROLE',
          targetMembership: target,
          targetRole: 'OWNER',
        }),
      ).allowed,
    ).toBe(true);
    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'TRANSFER_WORKSPACE_ACCESS',
          targetUserId: 'user-2',
          targetRole: 'OWNER',
          workspaceTransfersAllowed: true,
        }),
      ).allowed,
    ).toBe(true);

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'INVITE_WORKSPACE_MEMBER',
          targetWorkspaceId: 'ws-2',
          targetMembership: membership({ workspaceId: 'ws-2' }),
        }),
      ),
    ).toEqual(expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }));
  });

  it('denies owner self-management and cross-workspace target memberships', () => {
    const context = actorContext(workspaceActor());
    const ownMembership = membership({ userId: 'user-1', role: 'OWNER' });

    for (const action of [
      'SUSPEND_WORKSPACE_MEMBER',
      'REVOKE_WORKSPACE_MEMBER',
      'ASSIGN_WORKSPACE_ROLE',
    ] as AuthAuthorizationAction[]) {
      expect(
        authorizeAuthAction(
          authRequest({
            actorContext: context,
            action,
            targetMembership: ownMembership,
            activeOwnerCount: 2,
          }),
        ),
      ).toEqual(expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }));
    }

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'SUSPEND_WORKSPACE_MEMBER',
          targetWorkspaceId: 'ws-1',
          targetMembership: membership({
            workspaceId: 'ws-2',
            userId: 'user-2',
          }),
        }),
      ),
    ).toEqual(expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }));
  });

  it('denies the last active owner for every actor kind, with a conflict', () => {
    const lastOwner = membership({ userId: 'user-2', role: 'OWNER' });

    for (const actor of [workspaceActor(), globalActor()]) {
      expect(
        authorizeAuthAction(
          authRequest({
            actorContext: actorContext(actor),
            action: 'SUSPEND_WORKSPACE_MEMBER',
            targetMembership: lastOwner,
            activeOwnerCount: 1,
          }),
        ),
      ).toEqual(expect.objectContaining({ allowed: false, code: 'CONFLICT' }));
      expect(
        authorizeAuthAction(
          authRequest({
            actorContext: actorContext(actor),
            action: 'REVOKE_WORKSPACE_MEMBER',
            targetMembership: lastOwner,
            activeOwnerCount: 1,
          }),
        ),
      ).toEqual(expect.objectContaining({ allowed: false, code: 'CONFLICT' }));
    }
  });

  it('allows a platform admin every audited write and enforces second-person support recovery', () => {
    const context = actorContext(globalActor());
    const actions = [
      'PLATFORM_ADMIN_WRITE',
      'INITIATE_PASSWORD_RESET',
      'REVOKE_ACCOUNT_ACCESS',
      'RECOVER_LAST_OWNER',
    ] as AuthAuthorizationAction[];

    for (const action of actions) {
      expect(
        authorizeAuthAction(authRequest({ actorContext: context, action })),
      ).toEqual({ allowed: true, auditRequired: true });
    }

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'ADMIN_SUPPORT_RECOVERY',
          targetUserId: 'admin-2',
          approverUserId: 'admin-3',
        }),
      ),
    ).toEqual({ allowed: true, auditRequired: true });

    for (const approverUserId of ['admin-1', 'admin-2', null]) {
      expect(
        authorizeAuthAction(
          authRequest({
            actorContext: context,
            action: 'ADMIN_SUPPORT_RECOVERY',
            targetUserId: 'admin-2',
            approverUserId,
          }),
        ),
      ).toEqual(expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }));
    }
  });

  it('enforces the workspace transfer permission gate', () => {
    const context = actorContext(workspaceActor());

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: context,
          action: 'TRANSFER_WORKSPACE_ACCESS',
          targetUserId: 'user-2',
          targetRole: 'OWNER',
          workspaceTransfersAllowed: false,
        }),
      ),
    ).toEqual(expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }));
  });

  it('revokes sessions only for the owner, an owning workspace owner, or a platform admin', () => {
    const ownerContext = actorContext(workspaceActor());

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: ownerContext,
          action: 'REVOKE_SESSION',
          targetUserId: 'user-2',
          targetMembership: membership({ userId: 'user-2', role: 'CASHIER' }),
        }),
      ),
    ).toEqual({ allowed: true, auditRequired: true });

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: ownerContext,
          action: 'REVOKE_SESSION',
          targetUserId: 'user-2',
          targetMembership: membership({
            workspaceId: 'ws-2',
            userId: 'user-2',
          }),
        }),
      ),
    ).toEqual(expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }));

    // A membership record must belong to the session owner it describes.
    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: ownerContext,
          action: 'REVOKE_SESSION',
          targetUserId: 'user-2',
          targetMembership: membership({ userId: 'user-3', role: 'CASHIER' }),
        }),
      ),
    ).toEqual(expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }));

    expect(
      authorizeAuthAction(
        authRequest({
          actorContext: actorContext(globalActor()),
          action: 'REVOKE_SESSION',
          targetUserId: 'user-2',
        }),
      ),
    ).toEqual({ allowed: true, auditRequired: true });
  });
});

describe('evaluateStateExpectation', () => {
  const expectation = <TStatus extends string>(
    expectedStatus: TStatus,
    expectedUpdatedAt?: string,
  ): AuthStateExpectation<TStatus> => ({
    idempotencyKey: 'key-1',
    expectedStatus,
    expectedUpdatedAt,
  });

  it('proceeds when the current status and revision match', () => {
    expect(
      evaluateStateExpectation({
        currentStatus: 'ACTIVE',
        currentUpdatedAt: ISO,
        expectation: expectation('ACTIVE', ISO),
        appliedStatus: 'SUSPENDED',
      }),
    ).toEqual({ outcome: 'PROCEED' });
  });

  it('reports an already-applied transition without re-applying it', () => {
    expect(
      evaluateStateExpectation({
        currentStatus: 'SUSPENDED',
        currentUpdatedAt: ISO,
        expectation: expectation('ACTIVE', ISO),
        appliedStatus: 'SUSPENDED',
      }),
    ).toEqual({ outcome: 'ALREADY_APPLIED', currentStatus: 'SUSPENDED' });
  });

  it('conflicts on a stale status or stale revision', () => {
    expect(
      evaluateStateExpectation({
        currentStatus: 'SUSPENDED',
        currentUpdatedAt: ISO,
        expectation: expectation('ACTIVE', ISO),
        appliedStatus: 'REVOKED',
      }),
    ).toEqual(
      expect.objectContaining({
        outcome: 'CONFLICT',
        currentStatus: 'SUSPENDED',
      }),
    );

    expect(
      evaluateStateExpectation({
        currentStatus: 'ACTIVE',
        currentUpdatedAt: LATER_ISO,
        expectation: expectation('ACTIVE', ISO),
        appliedStatus: 'SUSPENDED',
      }),
    ).toEqual(
      expect.objectContaining({ outcome: 'CONFLICT', currentStatus: 'ACTIVE' }),
    );
  });

  it('proceeds on status alone when no revision token is supplied', () => {
    expect(
      evaluateStateExpectation({
        currentStatus: 'ACTIVE',
        currentUpdatedAt: LATER_ISO,
        expectation: expectation('ACTIVE'),
        appliedStatus: 'SUSPENDED',
      }),
    ).toEqual({ outcome: 'PROCEED' });
  });
});

describe('isLastActiveOwner', () => {
  it('detects the last active owner and ignores inactive/non-owner memberships', () => {
    const memberships = [
      membership({ id: 'mem-1', userId: 'user-1', role: 'OWNER' }),
      membership({
        id: 'mem-2',
        userId: 'user-2',
        role: 'OWNER',
        status: 'SUSPENDED',
      }),
      membership({ id: 'mem-3', userId: 'user-3', role: 'CASHIER' }),
    ];

    expect(isLastActiveOwner(memberships, 'ws-1', 'user-1')).toBe(true);
    expect(isLastActiveOwner(memberships, 'ws-1', 'user-2')).toBe(false);
    expect(
      isLastActiveOwner(
        [
          membership({ id: 'mem-1', userId: 'user-1', role: 'OWNER' }),
          membership({ id: 'mem-2', userId: 'user-2', role: 'OWNER' }),
        ],
        'ws-1',
        'user-1',
      ),
    ).toBe(false);
  });
});

describe('operation input contracts', () => {
  it('rejects caller-supplied actor authority in change-password input', () => {
    const result = ChangePasswordOperationInputSchema.safeParse({
      currentPassword: 'current-password',
      newPassword: 'new-password',
      idempotencyKey: 'key-1',
      actorUserId: 'user-1',
      role: 'ADMIN',
      workspaceRole: 'OWNER',
    });

    expect(result.success).toBe(false);
  });

  it('rejects non-owner roles and mismatched initial-owner invitations', () => {
    const base = {
      email: 'invited@example.com',
      workspaceId: 'ws-1',
      purpose: 'INITIAL_WORKSPACE_OWNER' as const,
      idempotencyKey: 'key-1',
    };

    expect(
      IssueInvitationOperationInputSchema.safeParse({
        ...base,
        invitedRole: 'CASHIER',
      }).success,
    ).toBe(false);
    expect(
      IssueInvitationOperationInputSchema.safeParse({
        ...base,
        invitedRole: 'ADMIN',
      }).success,
    ).toBe(false);
    expect(
      IssueInvitationOperationInputSchema.safeParse({
        ...base,
        invitedRole: 'OWNER',
        actorUserId: 'user-1',
      }).success,
    ).toBe(false);
  });

  it('requires a second-person approver distinct from the target admin', () => {
    expect(
      RecoverAdminSupportOperationInputSchema.safeParse({
        targetAdminUserId: 'admin-1',
        approverUserId: 'admin-1',
        idempotencyKey: 'key-1',
      }).success,
    ).toBe(false);
  });

  it('rejects platform admin roles in workspace transfers and permission updates', () => {
    expect(
      TransferWorkspaceAccessOperationInputSchema.safeParse({
        workspaceId: 'ws-1',
        toUserId: 'user-2',
        role: 'ADMIN',
        idempotencyKey: 'key-1',
      }).success,
    ).toBe(false);
    expect(
      UpdateWorkspaceTransferPermissionOperationInputSchema.safeParse({
        workspaceId: 'ws-1',
        transfersAllowed: 'yes',
        idempotencyKey: 'key-1',
      }).success,
    ).toBe(false);
  });

  it('requires expected status for membership and session revocation', () => {
    expect(
      SuspendMembershipOperationInputSchema.safeParse({
        membershipId: 'mem-1',
        idempotencyKey: 'key-1',
      }).success,
    ).toBe(false);
    expect(
      RevokeMembershipOperationInputSchema.safeParse({
        membershipId: 'mem-1',
        idempotencyKey: 'key-1',
        expectedStatus: 'ACTIVE',
        expectedUpdatedAt: ISO,
      }).success,
    ).toBe(true);
    expect(
      RevokeSessionOperationInputSchema.safeParse({
        sessionId: 'session-1',
        idempotencyKey: 'key-1',
      }).success,
    ).toBe(false);
  });

  it('requires a six-digit TOTP code and a bootstrap without caller-asserted completion', () => {
    expect(
      EnrollTotpOperationInputSchema.safeParse({
        sessionId: 'session-1',
        code: '12345',
        idempotencyKey: 'key-1',
      }).success,
    ).toBe(false);
    expect(
      EnrollTotpOperationInputSchema.safeParse({
        sessionId: 'session-1',
        code: '123456',
        idempotencyKey: 'key-1',
      }).success,
    ).toBe(true);
    expect(
      BootstrapFirstAdminOperationInputSchema.safeParse({
        email: 'admin@example.com',
        password: 'password',
        idempotencyKey: 'key-1',
        bootstrapCompleted: true,
      }).success,
    ).toBe(false);
  });

  it('trims and bounds idempotency keys', () => {
    expect(IdempotencyKeySchema.parse('  key-1  ')).toBe('key-1');
    expect(IdempotencyKeySchema.safeParse('   ').success).toBe(false);
    expect(IdempotencyKeySchema.safeParse('x'.repeat(129)).success).toBe(false);
  });

  it('builds a discriminated operation result with bounded failures', () => {
    const resultSchema = makeAuthOperationResultSchema(AcceptedOperationSchema);

    expect(
      resultSchema.parse({ outcome: 'SUCCEEDED', value: { accepted: true } }),
    ).toEqual({ outcome: 'SUCCEEDED', value: { accepted: true } });
    expect(
      resultSchema.parse({ outcome: 'FAILED', error: { code: 'FORBIDDEN' } }),
    ).toEqual({ outcome: 'FAILED', error: { code: 'FORBIDDEN' } });

    expect(
      resultSchema.safeParse({
        outcome: 'SUCCEEDED',
        value: { accepted: true },
        extra: true,
      }).success,
    ).toBe(false);
    expect(
      resultSchema.safeParse({ outcome: 'FAILED', error: { code: 'BOGUS' } })
        .success,
    ).toBe(false);
    expect(
      resultSchema.safeParse({
        outcome: 'FAILED',
        error: { code: 'FORBIDDEN', retryAfterSeconds: -1 },
      }).success,
    ).toBe(false);
  });
});
