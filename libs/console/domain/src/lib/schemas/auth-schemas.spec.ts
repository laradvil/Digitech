import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  ACCOUNT_STATUSES,
  AUTH_INVITATION_TTL_MS,
  AUTH_SESSION_IDLE_LOCK_MS,
  AUTH_SESSION_MAX_AGE_MS,
  AccountStatusSchema,
  ActorContextSchema,
  ActorRefSchema,
  AdminPasswordResetInputSchema,
  AdminSupportRecoveryInputSchema,
  AdminTotpEnrollmentInputSchema,
  AuthAuditEventSchema,
  AuthEmailAddressSchema,
  AuthErrorCodeSchema,
  AuthFailureSchema,
  AuthInvitationSchema,
  AuthSessionStateSchema,
  ConsumeInvitationInputSchema,
  EmailPasswordSignInInputSchema,
  EmailPasswordSignInResultSchema,
  ExpiredSessionStateSchema,
  FirstAdminBootstrapInputSchema,
  FirstAdminBootstrapStateSchema,
  IdentityRefSchema,
  IssueInvitationInputSchema,
  LockedSessionStateSchema,
  LockSessionInputSchema,
  MembershipStatusSchema,
  MfaPendingSessionStateSchema,
  PasswordChangeInputSchema,
  PasswordCredentialMetadataSchema,
  PasswordInputSchema,
  PasswordResetRequestInputSchema,
  PasswordUnlockInputSchema,
  PasswordUnlockResultSchema,
  ReauthenticateForCredentialChangeInputSchema,
  RecordAuthAuditInputSchema,
  RevokeAccountAccessInputSchema,
  RevokeInvitationInputSchema,
  RevokeMembershipInputSchema,
  RevokeSessionInputSchema,
  RevokedSessionStateSchema,
  SignOutInputSchema,
  SuspendMembershipInputSchema,
  TotpChallengeInputSchema,
  TotpChallengeResultSchema,
  TotpCodeInputSchema,
  TotpCredentialMetadataSchema,
  UnauthenticatedSessionStateSchema,
  UnlockSessionInputSchema,
  UpdateWorkspaceTransferPermissionInputSchema,
  ActiveSessionStateSchema,
  WorkspaceAccessTransferInputSchema,
  WorkspaceMembershipSchema,
  WorkspaceOnboardingStatusSchema,
  WorkspaceRoleSchema,
  WorkspaceStatusSchema,
} from './index';

const ISO = '2026-01-01T00:00:00+00:00';
const LATER_ISO = '2026-01-02T00:00:00+00:00';

const workspaceActor = {
  scope: 'WORKSPACE',
  userId: 'user-2',
  email: 'cashier@example.com',
  workspaceId: 'workspace-1',
  workspaceRole: 'CASHIER',
} as const;

const activeSession = {
  status: 'ACTIVE',
  id: 'session-1',
  actor: workspaceActor,
  activeWorkspaceId: 'workspace-1',
  authenticatedAt: ISO,
  expiresAt: '2026-01-01T12:00:00+00:00',
  lastActivityAt: '2026-01-01T01:00:00+00:00',
} as const;

const lockedSession = {
  ...activeSession,
  status: 'LOCKED',
  lockedAt: '2026-01-01T01:15:00+00:00',
} as const;

const expiredSession = {
  status: 'EXPIRED',
  id: 'session-1',
  userId: 'user-2',
  email: 'cashier@example.com',
  authenticatedAt: ISO,
  expiresAt: '2026-01-01T12:00:00+00:00',
} as const;

const revokedSession = {
  ...expiredSession,
  status: 'REVOKED',
} as const;

const mfaPendingSession = {
  status: 'MFA_PENDING',
  id: 'session-2',
  userId: 'user-3',
  email: 'admin@example.com',
  authenticatedAt: ISO,
  mfaChallengeExpiresAt: '2026-01-01T00:05:00+00:00',
} as const;

const invitation = {
  id: 'invitation-1',
  email: 'owner@example.com',
  workspaceId: 'workspace-1',
  purpose: 'INITIAL_WORKSPACE_OWNER',
  invitedRole: 'OWNER',
  invitedByUserId: 'admin-1',
  status: 'PENDING',
  issuedAt: ISO,
  expiresAt: '2026-01-08T00:00:00+00:00',
  consumedAt: null,
  revokedAt: null,
  updatedAt: ISO,
} as const;

const auditEvent = {
  id: 'audit-1',
  actor: workspaceActor,
  workspaceId: 'workspace-1',
  operation: 'MEMBERSHIP_SUSPENDED',
  targetType: 'MEMBERSHIP',
  targetId: 'membership-1',
  serverTimestamp: LATER_ISO,
  metadata: { reason: 'shift-end' },
} as const;

const SECRET_FIELDS = [
  'password',
  'currentPassword',
  'newPassword',
  'token',
  'accessToken',
  'refreshToken',
  'idToken',
  'secret',
  'totpSecret',
  'code',
  'activationCode',
  'pin',
  'hash',
  'salt',
  'verifier',
] as const;

function expectRejectsSecretFields(
  name: string,
  schema: z.ZodType,
  valid: Record<string, unknown>,
): void {
  for (const field of SECRET_FIELDS) {
    const result = schema.safeParse({
      ...valid,
      [field]: 'super-secret-value',
    });
    expect(
      result.success,
      `${name} must reject persisted/secret field "${field}"`,
    ).toBe(false);
  }
}

describe('Phase 00 auth schemas: constants and enums', () => {
  it('uses the policy 15m idle lock, 12h max age, and 7-day invitation TTL', () => {
    expect(AUTH_SESSION_IDLE_LOCK_MS).toBe(15 * 60 * 1000);
    expect(AUTH_SESSION_MAX_AGE_MS).toBe(12 * 60 * 60 * 1000);
    expect(AUTH_INVITATION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('covers the full account, onboarding, membership, and workspace role enums', () => {
    expect(ACCOUNT_STATUSES).toEqual([
      'PENDING_ACTIVATION',
      'ACTIVE',
      'SUSPENDED',
      'REVOKED',
      'DISABLED',
      'DELETED',
    ]);
    expect(AccountStatusSchema.options).toHaveLength(6);
    expect(WorkspaceRoleSchema.options).toEqual(['CASHIER', 'OWNER']);
    expect(MembershipStatusSchema.options).toEqual([
      'PENDING',
      'ACTIVE',
      'SUSPENDED',
      'REVOKED',
    ]);
    expect(WorkspaceOnboardingStatusSchema.options).toEqual([
      'PENDING',
      'ACTIVE',
    ]);
    expect(WorkspaceStatusSchema.options).toEqual(['SETUP_PENDING', 'READY']);
  });

  it('keeps the new onboarding enum distinct from the legacy workspace status', () => {
    expect(
      WorkspaceOnboardingStatusSchema.safeParse('SETUP_PENDING').success,
    ).toBe(false);
    expect(WorkspaceOnboardingStatusSchema.safeParse('READY').success).toBe(
      false,
    );
    expect(WorkspaceStatusSchema.parse('SETUP_PENDING')).toBe('SETUP_PENDING');
  });
});

describe('Phase 00 auth schemas: identity and actor context', () => {
  it('normalizes and validates email addresses', () => {
    expect(AuthEmailAddressSchema.parse('  User@Example.COM ')).toBe(
      'user@example.com',
    );
    expect(AuthEmailAddressSchema.safeParse('not-an-email').success).toBe(
      false,
    );
    expect(
      AuthEmailAddressSchema.safeParse(`${'a'.repeat(250)}@example.com`)
        .success,
    ).toBe(false);
  });

  it('accepts a minimal identity reference and rejects unknown authority fields', () => {
    expect(
      IdentityRefSchema.parse({
        userId: 'user-1',
        email: 'user@example.com',
      }),
    ).toEqual({ userId: 'user-1', email: 'user@example.com' });
    expect(
      IdentityRefSchema.safeParse({
        userId: 'user-1',
        email: 'user@example.com',
        role: 'ADMIN',
      }).success,
    ).toBe(false);
  });

  it('discriminates global admin and workspace-bound actors', () => {
    expect(
      ActorRefSchema.parse({
        scope: 'GLOBAL',
        userId: 'admin-1',
        email: 'admin@example.com',
        platformRole: 'ADMIN',
      }),
    ).toEqual({
      scope: 'GLOBAL',
      userId: 'admin-1',
      email: 'admin@example.com',
      platformRole: 'ADMIN',
    });
    expect(ActorRefSchema.parse(workspaceActor)).toEqual(workspaceActor);
    expect(
      ActorRefSchema.safeParse({ ...workspaceActor, platformRole: 'ADMIN' })
        .success,
    ).toBe(false);
    expect(
      ActorRefSchema.safeParse({
        scope: 'GLOBAL',
        userId: 'admin-1',
        email: 'admin@example.com',
        platformRole: 'ADMIN',
        workspaceId: 'workspace-1',
      }).success,
    ).toBe(false);
  });

  it('treats active workspace as context and enforces workspace actors to their own workspace', () => {
    expect(
      ActorContextSchema.parse({
        actor: workspaceActor,
        activeWorkspaceId: 'workspace-1',
      }).actor.scope,
    ).toBe('WORKSPACE');
    expect(
      ActorContextSchema.safeParse({
        actor: workspaceActor,
        activeWorkspaceId: 'workspace-2',
      }).success,
    ).toBe(false);
    expect(
      ActorContextSchema.safeParse({
        actor: workspaceActor,
        activeWorkspaceId: null,
      }).success,
    ).toBe(false);
    expect(
      ActorContextSchema.parse({
        actor: {
          scope: 'GLOBAL',
          userId: 'admin-1',
          email: 'admin@example.com',
          platformRole: 'ADMIN',
        },
        activeWorkspaceId: null,
      }),
    ).toEqual({
      actor: {
        scope: 'GLOBAL',
        userId: 'admin-1',
        email: 'admin@example.com',
        platformRole: 'ADMIN',
      },
      activeWorkspaceId: null,
    });
    expect(
      ActorContextSchema.safeParse({
        actor: {
          scope: 'GLOBAL',
          userId: 'admin-1',
          email: 'admin@example.com',
          platformRole: 'ADMIN',
        },
        activeWorkspaceId: 'workspace-2',
      }).success,
    ).toBe(true);
  });

  it('models workspace membership without platform ADMIN roles or unknown fields', () => {
    const member = {
      id: 'membership-1',
      userId: 'user-2',
      workspaceId: 'workspace-1',
      role: 'OWNER',
      status: 'ACTIVE',
      joinedAt: ISO,
      createdAt: ISO,
      updatedAt: ISO,
    };
    expect(WorkspaceMembershipSchema.parse(member)).toEqual(member);
    expect(
      WorkspaceMembershipSchema.safeParse({ ...member, role: 'ADMIN' }).success,
    ).toBe(false);
    expect(
      WorkspaceMembershipSchema.safeParse({ ...member, permissions: [] })
        .success,
    ).toBe(false);
  });
});

describe('Phase 00 auth schemas: credentials and reauthentication', () => {
  it('enforces only the six-character minimum with no character-class rules', () => {
    for (const password of [
      'abcdef',
      'ABCDEF',
      '123456',
      '!!!!!!',
      'P@ssw0rd',
    ]) {
      expect(PasswordInputSchema.safeParse(password).success).toBe(true);
    }
    expect(PasswordInputSchema.safeParse('abcde').success).toBe(false);
    expect(PasswordInputSchema.safeParse('').success).toBe(false);
  });

  it('keeps credential metadata free of passwords, hashes, salts, and verifiers', () => {
    const metadata = {
      userId: 'user-1',
      passwordSetAt: ISO,
      passwordChangedAt: null,
      failedAttempts: 0,
      cooldownUntil: null,
      updatedAt: ISO,
    };
    expect(PasswordCredentialMetadataSchema.parse(metadata)).toEqual(metadata);
    expect(
      PasswordCredentialMetadataSchema.safeParse({
        ...metadata,
        passwordSetAt: null,
        passwordChangedAt: LATER_ISO,
      }).success,
    ).toBe(false);
    expectRejectsSecretFields(
      'PasswordCredentialMetadataSchema',
      PasswordCredentialMetadataSchema,
      metadata,
    );
  });

  it('keeps TOTP enrollment metadata free of secrets and codes', () => {
    expect(
      TotpCredentialMetadataSchema.parse({
        userId: 'user-1',
        status: 'NOT_ENROLLED',
        enrolledAt: null,
        updatedAt: ISO,
      }),
    ).toEqual({
      userId: 'user-1',
      status: 'NOT_ENROLLED',
      enrolledAt: null,
      updatedAt: ISO,
    });
    expect(
      TotpCredentialMetadataSchema.parse({
        userId: 'user-1',
        status: 'ENROLLED',
        enrolledAt: ISO,
        updatedAt: LATER_ISO,
      }).status,
    ).toBe('ENROLLED');
    expect(
      TotpCredentialMetadataSchema.safeParse({
        userId: 'user-1',
        status: 'ENROLLED',
        enrolledAt: null,
        updatedAt: ISO,
      }).success,
    ).toBe(false);
    expectRejectsSecretFields(
      'TotpCredentialMetadataSchema',
      TotpCredentialMetadataSchema,
      {
        userId: 'user-1',
        status: 'ENROLLED',
        enrolledAt: ISO,
        updatedAt: ISO,
      },
    );
  });

  it('requires current-password reauthentication for credential changes only', () => {
    expect(
      ReauthenticateForCredentialChangeInputSchema.parse({
        currentPassword: 'abcdef',
      }),
    ).toEqual({ currentPassword: 'abcdef' });
    expect(
      ReauthenticateForCredentialChangeInputSchema.safeParse({
        currentPassword: 'abcdef',
        email: 'user@example.com',
      }).success,
    ).toBe(false);
    expect(
      PasswordChangeInputSchema.parse({
        currentPassword: 'abcdef',
        newPassword: 'abcdefg',
      }),
    ).toEqual({ currentPassword: 'abcdef', newPassword: 'abcdefg' });
    expect(
      PasswordChangeInputSchema.safeParse({
        currentPassword: 'abcdef',
        newPassword: 'abcdefg',
        password: 'abcdef',
      }).success,
    ).toBe(false);
  });
});

describe('Phase 00 auth schemas: session lifecycle and challenges', () => {
  it('parses every session state with the required context', () => {
    expect(AuthSessionStateSchema.parse({ status: 'UNAUTHENTICATED' })).toEqual(
      {
        status: 'UNAUTHENTICATED',
      },
    );
    expect(AuthSessionStateSchema.parse(mfaPendingSession)).toEqual(
      mfaPendingSession,
    );
    expect(AuthSessionStateSchema.parse(activeSession)).toEqual(activeSession);
    expect(AuthSessionStateSchema.parse(lockedSession)).toEqual(lockedSession);
    expect(AuthSessionStateSchema.parse(expiredSession)).toEqual(
      expiredSession,
    );
    expect(AuthSessionStateSchema.parse(revokedSession)).toEqual(
      revokedSession,
    );
  });

  it('does not allow credentials, tokens, or provider objects in session results', () => {
    expectRejectsSecretFields(
      'ActiveSessionStateSchema',
      ActiveSessionStateSchema,
      activeSession,
    );
    expectRejectsSecretFields(
      'MfaPendingSessionStateSchema',
      MfaPendingSessionStateSchema,
      mfaPendingSession,
    );
  });

  it('uses bounded enumeration-safe error codes without existence or factor leaks', () => {
    expect(AuthErrorCodeSchema.options).toEqual([
      'INVALID_CREDENTIALS',
      'RATE_LIMITED',
      'SERVICE_UNAVAILABLE',
      'INVALID_OR_EXPIRED_PROOF',
      'SESSION_EXPIRED',
      'SESSION_REVOKED',
    ]);
    expect(AuthErrorCodeSchema.safeParse('ACCOUNT_NOT_FOUND').success).toBe(
      false,
    );
    expect(AuthErrorCodeSchema.safeParse('WRONG_PASSWORD').success).toBe(false);
    expect(AuthErrorCodeSchema.safeParse('TOTP_CODE_INVALID').success).toBe(
      false,
    );
    expect(AuthFailureSchema.parse({ code: 'INVALID_CREDENTIALS' })).toEqual({
      code: 'INVALID_CREDENTIALS',
    });
    expect(
      AuthFailureSchema.parse({ code: 'RATE_LIMITED', retryAfterSeconds: 60 }),
    ).toEqual({ code: 'RATE_LIMITED', retryAfterSeconds: 60 });
    expect(
      AuthFailureSchema.safeParse({
        code: 'INVALID_CREDENTIALS',
        message: 'no such user',
      }).success,
    ).toBe(false);
  });

  it('parses email/password sign-in and typed results without credential leakage', () => {
    expect(
      EmailPasswordSignInInputSchema.parse({
        email: 'User@Example.com',
        password: 'abcdef',
      }),
    ).toEqual({ email: 'user@example.com', password: 'abcdef' });
    expect(
      EmailPasswordSignInInputSchema.safeParse({
        email: 'user@example.com',
        password: '12345',
      }).success,
    ).toBe(false);
    expect(
      EmailPasswordSignInInputSchema.safeParse({
        email: 'user@example.com',
        password: 'abcdef',
        token: 'bearer-token',
      }).success,
    ).toBe(false);

    expect(
      EmailPasswordSignInResultSchema.parse({
        outcome: 'AUTHENTICATED',
        session: activeSession,
      }),
    ).toEqual({ outcome: 'AUTHENTICATED', session: activeSession });
    expect(
      EmailPasswordSignInResultSchema.parse({
        outcome: 'MFA_PENDING',
        session: mfaPendingSession,
      }),
    ).toEqual({ outcome: 'MFA_PENDING', session: mfaPendingSession });
    expect(
      EmailPasswordSignInResultSchema.parse({
        outcome: 'FAILED',
        error: { code: 'INVALID_CREDENTIALS' },
      }),
    ).toEqual({ outcome: 'FAILED', error: { code: 'INVALID_CREDENTIALS' } });
    expect(
      EmailPasswordSignInResultSchema.safeParse({
        outcome: 'AUTHENTICATED',
        session: activeSession,
        password: 'abcdef',
      }).success,
    ).toBe(false);
    expect(
      EmailPasswordSignInResultSchema.safeParse({
        outcome: 'UNKNOWN',
        session: activeSession,
      }).success,
    ).toBe(false);
  });

  it('accepts only six-digit transient TOTP codes and keeps them out of results', () => {
    expect(TotpCodeInputSchema.parse('123456')).toBe('123456');
    expect(TotpCodeInputSchema.parse(' 123456 ')).toBe('123456');
    expect(TotpCodeInputSchema.safeParse('12345').success).toBe(false);
    expect(TotpCodeInputSchema.safeParse('1234567').success).toBe(false);
    expect(TotpCodeInputSchema.safeParse('abcdef').success).toBe(false);
    expect(TotpChallengeInputSchema.parse({ code: '123456' })).toEqual({
      code: '123456',
    });
    expect(
      TotpChallengeInputSchema.safeParse({ code: '123456', email: 'a@b.c' })
        .success,
    ).toBe(false);
    expect(
      TotpChallengeResultSchema.parse({
        outcome: 'AUTHENTICATED',
        session: activeSession,
      }),
    ).toEqual({ outcome: 'AUTHENTICATED', session: activeSession });
    expect(
      TotpChallengeResultSchema.parse({
        outcome: 'FAILED',
        error: { code: 'INVALID_OR_EXPIRED_PROOF' },
      }),
    ).toEqual({
      outcome: 'FAILED',
      error: { code: 'INVALID_OR_EXPIRED_PROOF' },
    });
    expect(
      TotpChallengeResultSchema.safeParse({
        outcome: 'AUTHENTICATED',
        session: activeSession,
        code: '123456',
      }).success,
    ).toBe(false);
    expect(
      AdminTotpEnrollmentInputSchema.safeParse({
        code: '123456',
        password: 'abcdef',
      }).success,
    ).toBe(false);
  });

  it('accepts password-only unlock and rejects email or PIN fields', () => {
    expect(PasswordUnlockInputSchema.parse({ password: 'abcdef' })).toEqual({
      password: 'abcdef',
    });
    expect(
      PasswordUnlockInputSchema.safeParse({
        password: 'abcdef',
        email: 'user@example.com',
      }).success,
    ).toBe(false);
    expect(
      PasswordUnlockInputSchema.safeParse({
        password: 'abcdef',
        pin: '123456',
      }).success,
    ).toBe(false);
    expect(
      PasswordUnlockResultSchema.parse({
        outcome: 'UNLOCKED',
        session: activeSession,
      }),
    ).toEqual({ outcome: 'UNLOCKED', session: activeSession });
    expect(
      PasswordUnlockResultSchema.safeParse({
        outcome: 'UNLOCKED',
        session: activeSession,
        password: 'abcdef',
      }).success,
    ).toBe(false);
    expect(LockSessionInputSchema.parse({ sessionId: 'session-1' })).toEqual({
      sessionId: 'session-1',
    });
    expect(
      LockSessionInputSchema.safeParse({
        sessionId: 'session-1',
        email: 'a@b.c',
      }).success,
    ).toBe(false);
    expect(
      SignOutInputSchema.safeParse({ sessionId: 'session-1', pin: '123456' })
        .success,
    ).toBe(false);
  });
});

describe('Phase 00 auth schemas: invitations and bootstrap', () => {
  it('enforces one-time email-bound invitation metadata and status timestamps', () => {
    expect(AuthInvitationSchema.parse(invitation)).toEqual(invitation);
    expect(
      AuthInvitationSchema.safeParse({ ...invitation, token: 'raw-token' })
        .success,
    ).toBe(false);
    expect(
      AuthInvitationSchema.safeParse({
        ...invitation,
        invitedRole: 'CASHIER',
      }).success,
    ).toBe(false);
    expect(
      AuthInvitationSchema.parse({
        ...invitation,
        status: 'CONSUMED',
        consumedAt: LATER_ISO,
      }),
    ).toMatchObject({ status: 'CONSUMED', consumedAt: LATER_ISO });
    expect(
      AuthInvitationSchema.safeParse({
        ...invitation,
        status: 'CONSUMED',
        consumedAt: LATER_ISO,
        revokedAt: LATER_ISO,
      }).success,
    ).toBe(false);
    expect(
      AuthInvitationSchema.parse({
        ...invitation,
        status: 'REVOKED',
        revokedAt: LATER_ISO,
      }),
    ).toMatchObject({ status: 'REVOKED', revokedAt: LATER_ISO });
    expect(
      AuthInvitationSchema.safeParse({
        ...invitation,
        status: 'PENDING',
        consumedAt: LATER_ISO,
      }).success,
    ).toBe(false);
    expect(
      AuthInvitationSchema.safeParse({
        ...invitation,
        status: 'EXPIRED',
        revokedAt: LATER_ISO,
      }).success,
    ).toBe(false);
  });

  it('resolves inviter authority outside the issue input and enforces the OWNER role', () => {
    expect(
      IssueInvitationInputSchema.parse({
        email: 'member@example.com',
        workspaceId: 'workspace-1',
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
      }),
    ).toEqual({
      email: 'member@example.com',
      workspaceId: 'workspace-1',
      purpose: 'WORKSPACE_MEMBER',
      invitedRole: 'CASHIER',
    });
    expect(
      IssueInvitationInputSchema.safeParse({
        email: 'owner@example.com',
        workspaceId: 'workspace-1',
        purpose: 'INITIAL_WORKSPACE_OWNER',
        invitedRole: 'CASHIER',
      }).success,
    ).toBe(false);
    expect(
      IssueInvitationInputSchema.safeParse({
        email: 'owner@example.com',
        workspaceId: 'workspace-1',
        purpose: 'INITIAL_WORKSPACE_OWNER',
        invitedRole: 'OWNER',
        invitedByUserId: 'admin-1',
      }).success,
    ).toBe(false);
    expect(
      RevokeInvitationInputSchema.parse({ invitationId: 'invitation-1' }),
    ).toEqual({ invitationId: 'invitation-1' });
    expect(
      RevokeInvitationInputSchema.safeParse({
        invitationId: 'invitation-1',
        email: 'a@b.c',
      }).success,
    ).toBe(false);
    expect(
      ConsumeInvitationInputSchema.parse({
        invitationToken: 'one-time-token',
        email: 'owner@example.com',
        password: 'abcdef',
      }),
    ).toEqual({
      invitationToken: 'one-time-token',
      email: 'owner@example.com',
      password: 'abcdef',
    });
    expect(
      ConsumeInvitationInputSchema.safeParse({
        invitationToken: 'one-time-token',
        email: 'owner@example.com',
        password: 'abcdef',
        workspaceId: 'workspace-1',
      }).success,
    ).toBe(false);
  });

  it('tracks one-time bootstrap completion without credential material', () => {
    expect(
      FirstAdminBootstrapStateSchema.parse({
        status: 'AVAILABLE',
        completedAt: null,
        completedByUserId: null,
      }),
    ).toEqual({
      status: 'AVAILABLE',
      completedAt: null,
      completedByUserId: null,
    });
    expect(
      FirstAdminBootstrapStateSchema.parse({
        status: 'COMPLETED',
        completedAt: LATER_ISO,
        completedByUserId: 'admin-1',
      }),
    ).toEqual({
      status: 'COMPLETED',
      completedAt: LATER_ISO,
      completedByUserId: 'admin-1',
    });
    expect(
      FirstAdminBootstrapStateSchema.safeParse({
        status: 'COMPLETED',
        completedAt: LATER_ISO,
        completedByUserId: null,
      }).success,
    ).toBe(false);
    expect(
      FirstAdminBootstrapStateSchema.safeParse({
        status: 'AVAILABLE',
        completedAt: LATER_ISO,
        completedByUserId: null,
      }).success,
    ).toBe(false);
    expect(
      FirstAdminBootstrapInputSchema.parse({
        email: 'admin@example.com',
        password: 'abcdef',
      }),
    ).toEqual({ email: 'admin@example.com', password: 'abcdef' });
    expect(
      FirstAdminBootstrapInputSchema.safeParse({
        email: 'admin@example.com',
        password: 'abcdef',
        totpCode: '123456',
      }).success,
    ).toBe(false);
  });
});

describe('Phase 00 auth schemas: recovery and revocation', () => {
  it('keeps admin-initiated resets and transfers free of password material', () => {
    expect(
      PasswordResetRequestInputSchema.parse({ email: 'user@example.com' }),
    ).toEqual({ email: 'user@example.com' });
    expect(
      PasswordResetRequestInputSchema.safeParse({
        email: 'user@example.com',
        password: 'abcdef',
      }).success,
    ).toBe(false);
    expect(
      AdminPasswordResetInputSchema.parse({ targetUserId: 'user-1' }),
    ).toEqual({ targetUserId: 'user-1' });
    expect(
      AdminPasswordResetInputSchema.safeParse({
        targetUserId: 'user-1',
        password: 'abcdef',
      }).success,
    ).toBe(false);
    expect(
      WorkspaceAccessTransferInputSchema.parse({
        workspaceId: 'workspace-1',
        toUserId: 'user-2',
        role: 'OWNER',
      }),
    ).toEqual({
      workspaceId: 'workspace-1',
      toUserId: 'user-2',
      role: 'OWNER',
    });
    expect(
      UpdateWorkspaceTransferPermissionInputSchema.parse({
        workspaceId: 'workspace-1',
        transfersAllowed: true,
      }),
    ).toEqual({ workspaceId: 'workspace-1', transfersAllowed: true });
    expect(
      UpdateWorkspaceTransferPermissionInputSchema.safeParse({
        workspaceId: 'workspace-1',
        transfersAllowed: 'yes',
      }).success,
    ).toBe(false);
  });

  it('requires a distinct second-person approver for ADMIN support recovery', () => {
    expect(
      AdminSupportRecoveryInputSchema.parse({
        targetAdminUserId: 'admin-1',
        approverUserId: 'admin-2',
      }),
    ).toEqual({ targetAdminUserId: 'admin-1', approverUserId: 'admin-2' });
    expect(
      AdminSupportRecoveryInputSchema.safeParse({
        targetAdminUserId: 'admin-1',
        approverUserId: 'admin-1',
      }).success,
    ).toBe(false);
  });

  it('accepts single-id revocation inputs and rejects unknown authority fields', () => {
    expect(RevokeSessionInputSchema.parse({ sessionId: 'session-1' })).toEqual({
      sessionId: 'session-1',
    });
    expect(
      SuspendMembershipInputSchema.parse({ membershipId: 'membership-1' }),
    ).toEqual({ membershipId: 'membership-1' });
    expect(
      RevokeMembershipInputSchema.parse({ membershipId: 'membership-1' }),
    ).toEqual({ membershipId: 'membership-1' });
    expect(RevokeAccountAccessInputSchema.parse({ userId: 'user-1' })).toEqual({
      userId: 'user-1',
    });
    expect(
      SuspendMembershipInputSchema.safeParse({
        membershipId: 'membership-1',
        userId: 'user-1',
      }).success,
    ).toBe(false);
    expect(
      RevokeAccountAccessInputSchema.safeParse({
        userId: 'user-1',
        role: 'ADMIN',
      }).success,
    ).toBe(false);
  });
});

describe('Phase 00 auth schemas: audit events', () => {
  it('parses immutable audit events with actor, workspace, target, and server time', () => {
    expect(AuthAuditEventSchema.parse(auditEvent)).toEqual(auditEvent);
    expect(
      AuthAuditEventSchema.parse({
        ...auditEvent,
        actor: null,
        workspaceId: null,
        operation: 'INVITATION_EXPIRED',
        targetType: 'INVITATION',
        targetId: 'invitation-1',
        metadata: null,
      }),
    ).toMatchObject({
      actor: null,
      workspaceId: null,
      metadata: null,
    });
  });

  it('rejects secret audit metadata and mismatched workspace/target attribution', () => {
    expect(
      AuthAuditEventSchema.safeParse({ ...auditEvent, password: 'x' }).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse({
        ...auditEvent,
        metadata: { password: 'x' },
      }).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse({
        ...auditEvent,
        metadata: { totpSecret: 'x' },
      }).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse({
        ...auditEvent,
        metadata: { accessToken: 'x' },
      }).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse({
        ...auditEvent,
        metadata: { nested: { value: 'x' } },
      }).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse({
        ...auditEvent,
        actor: { ...workspaceActor, workspaceId: 'workspace-2' },
      }).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.safeParse({
        ...auditEvent,
        targetType: 'WORKSPACE',
        targetId: 'workspace-2',
      }).success,
    ).toBe(false);
    expect(
      AuthAuditEventSchema.parse({
        ...auditEvent,
        targetType: 'WORKSPACE',
        targetId: 'workspace-1',
      }).targetId,
    ).toBe('workspace-1');
  });

  it('derives the trusted audit write input without id/serverTimestamp and keeps strict rejection', () => {
    const input = {
      actor: workspaceActor,
      workspaceId: 'workspace-1',
      operation: 'MEMBERSHIP_SUSPENDED',
      targetType: 'MEMBERSHIP',
      targetId: 'membership-1',
      metadata: { reason: 'shift-end' },
    };
    expect(RecordAuthAuditInputSchema.parse(input)).toEqual(input);
    expect(
      RecordAuthAuditInputSchema.safeParse({ ...input, id: 'audit-1' }).success,
    ).toBe(false);
    expect(
      RecordAuthAuditInputSchema.safeParse({
        ...input,
        serverTimestamp: LATER_ISO,
      }).success,
    ).toBe(false);
    expect(
      RecordAuthAuditInputSchema.safeParse({ ...input, password: 'x' }).success,
    ).toBe(false);
  });
});

describe('Phase 00 auth schemas: persisted vs transient secrets', () => {
  it('rejects secret fields across persisted and result schemas', () => {
    const cases: Array<{
      name: string;
      schema: z.ZodType;
      valid: Record<string, unknown>;
    }> = [
      {
        name: 'IdentityRefSchema',
        schema: IdentityRefSchema,
        valid: { userId: 'user-1', email: 'user@example.com' },
      },
      { name: 'ActorRefSchema', schema: ActorRefSchema, valid: workspaceActor },
      {
        name: 'ActorContextSchema',
        schema: ActorContextSchema,
        valid: { actor: workspaceActor, activeWorkspaceId: 'workspace-1' },
      },
      {
        name: 'WorkspaceMembershipSchema',
        schema: WorkspaceMembershipSchema,
        valid: {
          id: 'membership-1',
          userId: 'user-2',
          workspaceId: 'workspace-1',
          role: 'OWNER',
          status: 'ACTIVE',
          joinedAt: ISO,
          createdAt: ISO,
          updatedAt: ISO,
        },
      },
      {
        name: 'PasswordCredentialMetadataSchema',
        schema: PasswordCredentialMetadataSchema,
        valid: {
          userId: 'user-1',
          passwordSetAt: ISO,
          passwordChangedAt: null,
          failedAttempts: 0,
          cooldownUntil: null,
          updatedAt: ISO,
        },
      },
      {
        name: 'TotpCredentialMetadataSchema',
        schema: TotpCredentialMetadataSchema,
        valid: {
          userId: 'user-1',
          status: 'ENROLLED',
          enrolledAt: ISO,
          updatedAt: ISO,
        },
      },
      {
        name: 'UnauthenticatedSessionStateSchema',
        schema: UnauthenticatedSessionStateSchema,
        valid: { status: 'UNAUTHENTICATED' },
      },
      {
        name: 'MfaPendingSessionStateSchema',
        schema: MfaPendingSessionStateSchema,
        valid: mfaPendingSession,
      },
      {
        name: 'ActiveSessionStateSchema',
        schema: ActiveSessionStateSchema,
        valid: activeSession,
      },
      {
        name: 'LockedSessionStateSchema',
        schema: LockedSessionStateSchema,
        valid: lockedSession,
      },
      {
        name: 'ExpiredSessionStateSchema',
        schema: ExpiredSessionStateSchema,
        valid: expiredSession,
      },
      {
        name: 'RevokedSessionStateSchema',
        schema: RevokedSessionStateSchema,
        valid: revokedSession,
      },
      {
        name: 'AuthFailureSchema',
        schema: AuthFailureSchema,
        valid: { code: 'INVALID_CREDENTIALS' },
      },
      {
        name: 'EmailPasswordSignInResultSchema',
        schema: EmailPasswordSignInResultSchema,
        valid: { outcome: 'AUTHENTICATED', session: activeSession },
      },
      {
        name: 'TotpChallengeResultSchema',
        schema: TotpChallengeResultSchema,
        valid: { outcome: 'AUTHENTICATED', session: activeSession },
      },
      {
        name: 'PasswordUnlockResultSchema',
        schema: PasswordUnlockResultSchema,
        valid: { outcome: 'UNLOCKED', session: activeSession },
      },
      {
        name: 'AuthInvitationSchema',
        schema: AuthInvitationSchema,
        valid: invitation,
      },
      {
        name: 'FirstAdminBootstrapStateSchema',
        schema: FirstAdminBootstrapStateSchema,
        valid: {
          status: 'AVAILABLE',
          completedAt: null,
          completedByUserId: null,
        },
      },
      {
        name: 'AuthAuditEventSchema',
        schema: AuthAuditEventSchema,
        valid: auditEvent,
      },
    ];

    for (const testCase of cases) {
      expectRejectsSecretFields(testCase.name, testCase.schema, testCase.valid);
    }
  });

  it('keeps secrets only in explicitly transient input schemas', () => {
    expect(
      PasswordChangeInputSchema.safeParse({
        currentPassword: 'abcdef',
        newPassword: 'abcdefg',
      }).success,
    ).toBe(true);
    expect(TotpChallengeInputSchema.safeParse({ code: '123456' }).success).toBe(
      true,
    );
    expect(
      ConsumeInvitationInputSchema.safeParse({
        invitationToken: 'token',
        email: 'owner@example.com',
        password: 'abcdef',
      }).success,
    ).toBe(true);
    expect(
      FirstAdminBootstrapInputSchema.safeParse({
        email: 'admin@example.com',
        password: 'abcdef',
      }).success,
    ).toBe(true);
  });

  it('preserves the legacy PIN unlock schema while adding password-only unlock', () => {
    expect(UnlockSessionInputSchema.parse({ pin: '123456' })).toEqual({
      pin: '123456',
    });
    expect(PasswordUnlockInputSchema.safeParse({ pin: '123456' }).success).toBe(
      false,
    );
  });
});
