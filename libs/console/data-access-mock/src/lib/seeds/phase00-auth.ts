import {
  addAuthDurationMs,
  AuthInvitationSchema,
  DEFAULT_WORKSPACE_ID,
  WorkspaceMembershipSchema,
  type AccountStatus,
  type AuthInvitation,
  type ISODate,
  type TotpEnrollmentStatus,
  type WorkspaceId,
  type WorkspaceMembership,
  type WorkspaceOnboardingStatus,
} from '@console/domain';

/**
 * Isolated Phase 00 mock-auth fixtures (Plan Section C).
 *
 * Everything here is fake mock-only material: seeded email/password
 * credentials (precomputed PBKDF2-SHA256 hashes, following
 * `seeds/access.ts`), a fake seeded TOTP code for platform `ADMIN`
 * fixtures, and seeded invitations with known mock tokens. None of this
 * is real account material, and no production code path may import these
 * fixtures — they exist only inside `libs/console/data-access-mock`.
 * The documented dev passwords below are the mock sign-in passwords for
 * the seeded fixture accounts.
 */

const PBKDF2_ITERATIONS = 100_000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const MOCK_PHASE00_WORKSPACE_DEFAULT: WorkspaceId = DEFAULT_WORKSPACE_ID;
export const MOCK_PHASE00_WORKSPACE_HARBOR: WorkspaceId = 'ws-phase00-harbor';
export const MOCK_PHASE00_WORKSPACE_PENDING: WorkspaceId = 'ws-phase00-pending';

/** Fake seeded TOTP code shared by the mock platform-`ADMIN` fixtures. */
export const MOCK_PHASE00_TOTP_CODE = '123456';

/** Fake seeded sign-in credential for an enrolled platform `ADMIN`. */
export const MOCK_PHASE00_ADMIN_CREDENTIAL = {
  userId: 'phase00-admin',
  email: 'admin@phase00.example.test',
  password: 'admin-password',
  totpCode: MOCK_PHASE00_TOTP_CODE,
} as const;

/** Fake seeded sign-in credential for a platform `ADMIN` without TOTP enrollment. */
export const MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL = {
  userId: 'phase00-admin-unenrolled',
  email: 'admin-unenrolled@phase00.example.test',
  password: 'admin-unenrolled-password',
  totpCode: MOCK_PHASE00_TOTP_CODE,
} as const;

/** Fake seeded credential for the sole `OWNER` of the default workspace. */
export const MOCK_PHASE00_OWNER_CREDENTIAL = {
  userId: 'phase00-owner',
  email: 'owner@phase00.example.test',
  password: 'owner-password',
} as const;

/** Fake seeded credential for a default-workspace `CASHIER`. */
export const MOCK_PHASE00_CASHIER_CREDENTIAL = {
  userId: 'phase00-cashier',
  email: 'cashier@phase00.example.test',
  password: 'cashier-password',
} as const;

/** Fake seeded credentials for the two `OWNER`s of the harbor workspace. */
export const MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL = {
  userId: 'phase00-owner-harbor-a',
  email: 'harbor-owner-a@phase00.example.test',
  password: 'harbor-owner-password',
} as const;
export const MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL = {
  userId: 'phase00-owner-harbor-b',
  email: 'harbor-owner-b@phase00.example.test',
  password: 'harbor-owner-password',
} as const;

/** Fake seeded credential for a harbor-workspace `CASHIER` (cross-workspace target). */
export const MOCK_PHASE00_HARBOR_CASHIER_CREDENTIAL = {
  userId: 'phase00-cashier-harbor',
  email: 'harbor-cashier@phase00.example.test',
  password: 'cashier-password',
} as const;

/** Fake seeded credentials inside the still-`PENDING` onboarding workspace. */
export const MOCK_PHASE00_PENDING_OWNER_CREDENTIAL = {
  userId: 'phase00-pending-owner',
  email: 'pending-owner@phase00.example.test',
  password: 'pending-owner-password',
} as const;
export const MOCK_PHASE00_PENDING_CASHIER_CREDENTIAL = {
  userId: 'phase00-pending-cashier',
  email: 'pending-cashier@phase00.example.test',
  password: 'pending-cashier-password',
} as const;

/** Fake seeded password shared by the non-`ACTIVE` fixture accounts. */
export const MOCK_PHASE00_INACTIVE_PASSWORD = 'inactive-password';

/** Non-`ACTIVE` fixture accounts probed by anti-enumeration scenario `AUTH-02`. */
export const MOCK_PHASE00_INACTIVE_CREDENTIALS = {
  pendingActivation: {
    userId: 'phase00-pending-activation',
    email: 'pending-activation@phase00.example.test',
  },
  suspended: {
    userId: 'phase00-suspended',
    email: 'suspended@phase00.example.test',
  },
  revoked: {
    userId: 'phase00-revoked',
    email: 'revoked@phase00.example.test',
  },
  disabled: {
    userId: 'phase00-disabled',
    email: 'disabled@phase00.example.test',
  },
} as const;

/** Known mock token for the seeded pending member invitation (`ONB-02`). */
export const MOCK_PHASE00_SEED_INVITATION = {
  invitationId: 'phase00-invitation-seed',
  token: 'phase00-seed-invitation-token',
  email: 'invitee@phase00.example.test',
  password: 'invitee-password',
} as const;

/** Known mock token for the seeded already-expired invitation (`ONB-03`). */
export const MOCK_PHASE00_EXPIRED_INVITATION_TOKEN =
  'phase00-expired-invitation-token';

export interface MockPhase00SeedAccount {
  readonly id: string;
  readonly email: string;
  readonly status: AccountStatus;
  readonly platformAdmin: boolean;
  readonly passwordSalt: string | null;
  readonly passwordHash: string | null;
  readonly passwordIterations: number;
  readonly passwordSetAt: ISODate | null;
  readonly passwordChangedAt: ISODate | null;
  readonly totpStatus: TotpEnrollmentStatus;
  readonly totpEnrolledAt: ISODate | null;
  readonly totpCode: string | null;
  readonly createdAt: ISODate;
}

export interface MockPhase00SeedWorkspace {
  readonly id: WorkspaceId;
  readonly onboardingStatus: WorkspaceOnboardingStatus;
  readonly transfersAllowed: boolean;
  readonly createdAt: ISODate;
  readonly updatedAt: ISODate;
}

/** Seeded invitation record plus its mock-only link token (never returned publicly). */
export interface MockPhase00SeedInvitation extends AuthInvitation {
  readonly token: string;
}

export interface MockPhase00AuthSeed {
  readonly accounts: readonly MockPhase00SeedAccount[];
  readonly memberships: readonly WorkspaceMembership[];
  readonly workspaces: readonly MockPhase00SeedWorkspace[];
  readonly invitations: readonly MockPhase00SeedInvitation[];
}

function daysAgo(isoTimestamp: ISODate, days: number): ISODate {
  return addAuthDurationMs(isoTimestamp, -days * DAY_MS);
}

function daysAhead(isoTimestamp: ISODate, days: number): ISODate {
  return addAuthDurationMs(isoTimestamp, days * DAY_MS);
}

function seededAccount(
  credential: {
    readonly userId: string;
    readonly email: string;
  },
  hash: string,
  createdAt: ISODate,
  overrides: Partial<MockPhase00SeedAccount> = {},
): MockPhase00SeedAccount {
  return {
    id: credential.userId,
    email: credential.email,
    status: 'ACTIVE',
    platformAdmin: false,
    passwordSalt: `phase00-salt-${credential.userId}`,
    passwordHash: hash,
    passwordIterations: PBKDF2_ITERATIONS,
    passwordSetAt: createdAt,
    passwordChangedAt: null,
    totpStatus: 'NOT_ENROLLED',
    totpEnrolledAt: null,
    totpCode: null,
    createdAt,
    ...overrides,
  };
}

function membership(
  id: string,
  userId: string,
  workspaceId: WorkspaceId,
  role: 'OWNER' | 'CASHIER',
  timestamp: ISODate,
): WorkspaceMembership {
  return WorkspaceMembershipSchema.parse({
    id,
    userId,
    workspaceId,
    role,
    status: 'ACTIVE',
    joinedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}

/**
 * Builds a fresh Phase 00 mock seed state anchored at `nowIso`, so
 * invitation expiry (7 days) and account/membership timestamps are
 * deterministic relative to the mock instance clock.
 */
export function createMockPhase00AuthSeed(
  nowIso: ISODate,
): MockPhase00AuthSeed {
  const createdAt = daysAgo(nowIso, 30);

  const accounts: MockPhase00SeedAccount[] = [
    seededAccount(
      MOCK_PHASE00_ADMIN_CREDENTIAL,
      '93a9607f0e6b9957c3a25ab6404da202a2c4541f54c8db1eb44972a53b2b5c3a',
      createdAt,
      {
        platformAdmin: true,
        totpStatus: 'ENROLLED',
        totpEnrolledAt: createdAt,
        totpCode: MOCK_PHASE00_TOTP_CODE,
      },
    ),
    seededAccount(
      MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL,
      '9a153bd88ef7efe637e0a95fabf65ebdea0b209110033e1d311d74ad467ce338',
      createdAt,
      {
        platformAdmin: true,
        totpCode: MOCK_PHASE00_TOTP_CODE,
      },
    ),
    seededAccount(
      MOCK_PHASE00_OWNER_CREDENTIAL,
      'ea482905e42b6a0f692c38b187a71731f69433317d0cfe5d7f7c12120f6c71be',
      createdAt,
    ),
    seededAccount(
      MOCK_PHASE00_CASHIER_CREDENTIAL,
      'be61a864297d52d4e04b1e1ca6373a0c7c4efe6c2e54fec6a28d225f84fe669c',
      createdAt,
    ),
    seededAccount(
      MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL,
      'd90ce40efee2728d03d511d2cf0a9ce4b1d14fb0efdcdc92535cc4ef09d12ca4',
      createdAt,
    ),
    seededAccount(
      MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL,
      '34b15c0f21747baffd8a77e1895c5fa3f8fba9b6cc6e3f469dc6eb5e0eb98217',
      createdAt,
    ),
    seededAccount(
      MOCK_PHASE00_HARBOR_CASHIER_CREDENTIAL,
      'db1c885774de57a463fb0f4473c76b8dba59493cd0df560901fa28d43d523f32',
      createdAt,
    ),
    seededAccount(
      MOCK_PHASE00_PENDING_OWNER_CREDENTIAL,
      'e313b59c29f8984b1f491741d6352ef0c03579c81091557394c757b83e4313e4',
      createdAt,
    ),
    seededAccount(
      MOCK_PHASE00_PENDING_CASHIER_CREDENTIAL,
      '43d29e6969cb1b086f5027da397e8d36b197f810bc6f1e157dfc330c28971af2',
      createdAt,
    ),
    seededAccount(
      MOCK_PHASE00_INACTIVE_CREDENTIALS.pendingActivation,
      'ddbacfb6c550b22b24f263939266f750bae08c1c7ec69f5e6fcfc546b5fd080e',
      createdAt,
      { status: 'PENDING_ACTIVATION' },
    ),
    seededAccount(
      MOCK_PHASE00_INACTIVE_CREDENTIALS.suspended,
      '5c665cba955d40ce81c2101f1d0457958afb344985896694c8a68d36889fb359',
      createdAt,
      { status: 'SUSPENDED' },
    ),
    seededAccount(
      MOCK_PHASE00_INACTIVE_CREDENTIALS.revoked,
      'ffa8e065224109b098df21170d914ed175e5e49a54ff13af7363c7a48c472d88',
      createdAt,
      { status: 'REVOKED' },
    ),
    seededAccount(
      MOCK_PHASE00_INACTIVE_CREDENTIALS.disabled,
      'f0e148886d4280f82d1def53d550fd9a2e4454a02d88e6e127891359bea1d723',
      createdAt,
      { status: 'DISABLED' },
    ),
    // Pre-created invited account for the seeded pending invitation: it
    // has no password credential until the invitation is consumed.
    seededAccount(
      { userId: 'phase00-invitee', email: MOCK_PHASE00_SEED_INVITATION.email },
      '',
      createdAt,
      {
        status: 'PENDING_ACTIVATION',
        passwordSalt: null,
        passwordHash: null,
        passwordSetAt: null,
      },
    ),
  ];

  const memberships: WorkspaceMembership[] = [
    membership(
      'phase00-membership-owner-default',
      MOCK_PHASE00_OWNER_CREDENTIAL.userId,
      MOCK_PHASE00_WORKSPACE_DEFAULT,
      'OWNER',
      createdAt,
    ),
    membership(
      'phase00-membership-cashier-default',
      MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
      MOCK_PHASE00_WORKSPACE_DEFAULT,
      'CASHIER',
      createdAt,
    ),
    membership(
      'phase00-membership-owner-harbor-a',
      MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.userId,
      MOCK_PHASE00_WORKSPACE_HARBOR,
      'OWNER',
      createdAt,
    ),
    membership(
      'phase00-membership-owner-harbor-b',
      MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.userId,
      MOCK_PHASE00_WORKSPACE_HARBOR,
      'OWNER',
      createdAt,
    ),
    membership(
      'phase00-membership-cashier-harbor',
      MOCK_PHASE00_HARBOR_CASHIER_CREDENTIAL.userId,
      MOCK_PHASE00_WORKSPACE_HARBOR,
      'CASHIER',
      createdAt,
    ),
    membership(
      'phase00-membership-owner-pending',
      MOCK_PHASE00_PENDING_OWNER_CREDENTIAL.userId,
      MOCK_PHASE00_WORKSPACE_PENDING,
      'OWNER',
      createdAt,
    ),
    membership(
      'phase00-membership-cashier-pending',
      MOCK_PHASE00_PENDING_CASHIER_CREDENTIAL.userId,
      MOCK_PHASE00_WORKSPACE_PENDING,
      'CASHIER',
      createdAt,
    ),
  ];

  const workspaces: MockPhase00SeedWorkspace[] = [
    {
      id: MOCK_PHASE00_WORKSPACE_DEFAULT,
      onboardingStatus: 'ACTIVE',
      // Owner-initiated transfers are enabled here so the transfer
      // permission flag has an allowed fixture; harbor keeps it disabled.
      transfersAllowed: true,
      createdAt,
      updatedAt: createdAt,
    },
    {
      id: MOCK_PHASE00_WORKSPACE_HARBOR,
      onboardingStatus: 'ACTIVE',
      transfersAllowed: false,
      createdAt,
      updatedAt: createdAt,
    },
    {
      id: MOCK_PHASE00_WORKSPACE_PENDING,
      onboardingStatus: 'PENDING',
      transfersAllowed: true,
      createdAt,
      updatedAt: createdAt,
    },
  ];

  const invitations: MockPhase00SeedInvitation[] = [
    {
      ...AuthInvitationSchema.parse({
        id: MOCK_PHASE00_SEED_INVITATION.invitationId,
        email: MOCK_PHASE00_SEED_INVITATION.email,
        workspaceId: MOCK_PHASE00_WORKSPACE_DEFAULT,
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        invitedByUserId: MOCK_PHASE00_OWNER_CREDENTIAL.userId,
        status: 'PENDING',
        issuedAt: daysAgo(nowIso, 1),
        expiresAt: daysAhead(nowIso, 6),
        consumedAt: null,
        revokedAt: null,
        updatedAt: daysAgo(nowIso, 1),
      }),
      token: MOCK_PHASE00_SEED_INVITATION.token,
    },
    {
      ...AuthInvitationSchema.parse({
        id: 'phase00-invitation-expired',
        email: 'expired-invitee@phase00.example.test',
        workspaceId: MOCK_PHASE00_WORKSPACE_DEFAULT,
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        invitedByUserId: MOCK_PHASE00_OWNER_CREDENTIAL.userId,
        status: 'PENDING',
        issuedAt: daysAgo(nowIso, 8),
        expiresAt: daysAgo(nowIso, 1),
        consumedAt: null,
        revokedAt: null,
        updatedAt: daysAgo(nowIso, 8),
      }),
      token: MOCK_PHASE00_EXPIRED_INVITATION_TOKEN,
    },
  ];

  return { accounts, memberships, workspaces, invitations };
}
