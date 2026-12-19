import { Inject, Injectable, InjectionToken, Optional } from '@angular/core';
import {
  Phase00AuthRepo,
  parseOrThrowRepoError,
  RepoError,
  type RepoRequestOptions,
} from '@console/data-access';
import {
  AUTH_INVITATION_TTL_MS,
  AUTH_SESSION_IDLE_LOCK_MS,
  AUTH_SESSION_MAX_AGE_MS,
  AcceptedOperationSchema,
  AuthAuditEventSchema,
  AuthAuditQuerySchema,
  AuthInvitationQuerySchema,
  AuthInvitationSchema,
  AuthSessionStateSchema,
  BootstrapFirstAdminOperationInputSchema,
  ChangePasswordOperationInputSchema,
  ConsumeInvitationOperationInputSchema,
  EmailPasswordSignInInputSchema,
  EnrollTotpOperationInputSchema,
  InitiateAdminPasswordResetOperationInputSchema,
  IssueInvitationOperationInputSchema,
  LockSessionOperationInputSchema,
  PasswordCredentialMetadataSchema,
  PasswordResetRequestInputSchema,
  ReadSessionOperationInputSchema,
  RefreshSessionOperationInputSchema,
  RecordAuthAuditInputSchema,
  ReissueInvitationOperationInputSchema,
  RecoverAdminSupportOperationInputSchema,
  RevokeAccountAccessOperationInputSchema,
  RevokeInvitationOperationInputSchema,
  RevokeMembershipOperationInputSchema,
  RevokeSessionOperationInputSchema,
  RevokedSessionStateSchema,
  SignOutOperationInputSchema,
  SuspendMembershipOperationInputSchema,
  TotpCredentialMetadataSchema,
  TransferWorkspaceAccessOperationInputSchema,
  UnlockPasswordOperationInputSchema,
  UpdateWorkspaceTransferPermissionOperationInputSchema,
  VerifyTotpChallengeOperationInputSchema,
  WorkspaceMembershipQuerySchema,
  WorkspaceMembershipSchema,
  addAuthDurationMs,
  authorizeAuthAction,
  authorizeAuthTenantQuery,
  evaluateAuthIdleLock,
  evaluateAuthInvitationExpiry,
  evaluateAuthSessionAge,
  evaluateStateExpectation,
  isAuthAuditRequired,
  redactAuthAuditMetadata,
  resolveTrustedActor,
  type AcceptedOperation,
  type AccountStatus,
  type ActorContext,
  type ActorRef,
  type AuthAuditEvent,
  type AuthAuditOperation,
  type AuthAuditPage,
  type AuthAuditQuery,
  type AuthErrorCode,
  type AuthInvitation,
  type AuthInvitationPage,
  type AuthInvitationQuery,
  type AuthOperationError,
  type AuthOperationErrorCode,
  type AuthOperationResult,
  type AuthQueryCursor,
  type AuthQueryLimit,
  type AuthSessionState,
  type AuthSessionStatus,
  type BootstrapFirstAdminOperationInput,
  type ChangePasswordOperationInput,
  type ConsumeInvitationOperationInput,
  type EmailPasswordSignInInput,
  type EmailPasswordSignInResult,
  type EnrollTotpOperationInput,
  type FirstAdminBootstrapState,
  type ISODate,
  type Id,
  type InitiateAdminPasswordResetOperationInput,
  type IssueInvitationOperationInput,
  type LockSessionOperationInput,
  type LockedSessionState,
  type MembershipStatus,
  type PasswordCredentialMetadata,
  type PasswordResetRequestInput,
  type PasswordUnlockResult,
  type ReadSessionOperationInput,
  type RecoverAdminSupportOperationInput,
  type RefreshSessionOperationInput,
  type ReissueInvitationOperationInput,
  type RevokeAccountAccessOperationInput,
  type RevokeInvitationOperationInput,
  type RevokeMembershipOperationInput,
  type RevokeSessionOperationInput,
  type RevokedSessionState,
  type SignOutOperationInput,
  type SuspendMembershipOperationInput,
  type TotpChallengeResult,
  type TotpCredentialMetadata,
  type TransferWorkspaceAccessOperationInput,
  type UnauthenticatedSessionState,
  type UnlockPasswordOperationInput,
  type UpdateWorkspaceTransferPermissionOperationInput,
  type VerifyTotpChallengeOperationInput,
  type WorkspaceId,
  type WorkspaceMembership,
  type WorkspaceMembershipPage,
  type WorkspaceMembershipQuery,
  type WorkspaceOnboardingStatus,
  type WorkspaceRole,
} from '@console/domain';

import {
  createMockPhase00AuthSeed,
  MOCK_PHASE00_TOTP_CODE,
} from '../seeds/phase00-auth';
import {
  generateSaltHex,
  hashSecretPbkdf2,
  verifySecretPbkdf2,
} from '../utils/crypto-hash';

/**
 * Isolated Phase 00 mock auth adapter (Plan Section C).
 *
 * Implements `Phase00AuthRepo` over in-memory seeded fixtures only:
 * fake email/password credentials (PBKDF2 hashes from the existing mock
 * crypto helper), a fake seeded `ADMIN` TOTP code, POLICY §6 rate
 * limiting/cooldowns, idempotency-key recording with commit-time
 * expected-status/`updatedAt` checks (`evaluateStateExpectation`), and
 * injectable connectivity-loss simulation. This adapter is additive
 * beside the legacy PIN `MockAuthRepo`; it is not wired into the console
 * app providers, and no offline credential verification exists anywhere
 * in the production domain/data-access libraries.
 *
 * Session model: the mock is a single-terminal trusted boundary.
 * Credential operations that return a session (`signIn`,
 * `verifyTotpChallenge`, `consumeInvitation`, `bootstrapFirstAdmin`)
 * also install that session as the current verified session, which is
 * how operations without a `sessionId` input (change password,
 * invitations, membership changes, lists, …) resolve their actor.
 * Session IDs are deterministic (`phase00-session-<n>` in creation
 * order). Inputs are validated with the domain Zod schemas
 * (`parseOrThrowRepoError`, so malformed inputs — e.g. a password under
 * the 6-character Firebase policy — throw `RepoError('VALIDATION')`),
 * state-changing operations are recorded by idempotency key and replay
 * their stored successful result, and results are bounded typed
 * outcomes with no passwords, TOTP codes/secrets, or tokens.
 *
 * Connectivity (`setOnline` / `options.online`): while offline, fresh
 * credential verification (`signIn`, `verifyTotpChallenge`,
 * `enrollTotp`, `unlockPassword`, `changePassword`), onboarding
 * (`consumeInvitation`, `bootstrapFirstAdmin`), refresh/revalidation,
 * privileged writes, and tenant queries fail `SERVICE_UNAVAILABLE`
 * without falling back to cached state. An already-authenticated
 * `ACTIVE` session is retained until its normal 12h expiry (NET-02);
 * `readSession` still returns its retained state, and the purely local
 * guard actions `lockSession`/`signOut` still succeed offline.
 * Idempotent replays of already-applied operations return their stored
 * result without a new trusted check.
 */

export interface MockPhase00AuthRepoOptions {
  /** Initial simulated connectivity. Default `true` (online). */
  readonly online?: boolean;
  /** Injectable mock clock returning an ISO timestamp or `Date`. */
  readonly now?: () => ISODate | Date;
}

export const MOCK_PHASE00_AUTH_OPTIONS =
  new InjectionToken<MockPhase00AuthRepoOptions>('MOCK_PHASE00_AUTH_OPTIONS');

/** Mock-only MFA challenge lifetime for `MFA_PENDING` sessions. */
export const MOCK_PHASE00_MFA_CHALLENGE_TTL_MS = 10 * 60 * 1000;

const PBKDF2_ITERATIONS = 100_000;
const BOOTSTRAP_ADMIN_USER_ID = 'phase00-bootstrap-admin';

const SIGN_IN_MAX_FAILED_ATTEMPTS = 5;
const SIGN_IN_FAILURE_WINDOW_MS = 15 * 60 * 1000;
const SIGN_IN_COOLDOWN_BASE_SECONDS = 60;
const SIGN_IN_COOLDOWN_MAX_SECONDS = 15 * 60;
const UNLOCK_MAX_FAILED_ATTEMPTS = 5;
const TOTP_MAX_FAILED_ATTEMPTS = 5;
const PASSWORD_RESET_MAX_PER_WINDOW = 3;
const PASSWORD_RESET_WINDOW_MS = 15 * 60 * 1000;
const INVITATION_REISSUE_MAX_PER_WINDOW = 5;
const INVITATION_REISSUE_WINDOW_MS = 24 * 60 * 60 * 1000;
const CURSOR_PREFIX = 'phase00-cursor:';

interface AccountRecord {
  id: string;
  email: string;
  status: AccountStatus;
  platformAdmin: boolean;
  passwordSalt: string | null;
  passwordHash: string | null;
  passwordIterations: number;
  passwordSetAt: ISODate | null;
  passwordChangedAt: ISODate | null;
  passwordFailedAttempts: number;
  totpStatus: 'NOT_ENROLLED' | 'ENROLLED';
  totpEnrolledAt: ISODate | null;
  totpCode: string | null;
  createdAt: ISODate;
}

interface WorkspaceRecord {
  id: WorkspaceId;
  onboardingStatus: WorkspaceOnboardingStatus;
  transfersAllowed: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

interface InvitationRecord extends AuthInvitation {
  token: string;
}

interface SessionRecord {
  id: string;
  userId: string;
  email: string;
  status: AuthSessionStatus;
  actor: ActorRef | null;
  activeWorkspaceId: WorkspaceId | null;
  authenticatedAt: ISODate;
  expiresAt: ISODate;
  lastActivityAt: ISODate;
  lockedAt: ISODate | null;
  mfaChallengeExpiresAt: ISODate | null;
  unlockFailedAttempts: number;
  totpFailedAttempts: number;
  signedOut: boolean;
}

interface SignInFailureRecord {
  failedAttempts: number;
  windowStart: ISODate;
}

type ActorResolution =
  | {
      readonly outcome: 'RESOLVED';
      readonly context: ActorContext;
      readonly membership: WorkspaceMembership | null;
      readonly session: SessionRecord;
    }
  | { readonly outcome: 'FAILED'; readonly error: AuthOperationError };

function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function succeeded<T>(value: T): AuthOperationResult<T> {
  return { outcome: 'SUCCEEDED', value: cloneValue(value) };
}

function failed<T>(
  code: AuthOperationErrorCode,
  retryAfterSeconds?: number,
): AuthOperationResult<T> {
  return {
    outcome: 'FAILED',
    error:
      retryAfterSeconds === undefined ? { code } : { code, retryAfterSeconds },
  };
}

function authFailure(code: AuthErrorCode, retryAfterSeconds?: number) {
  return retryAfterSeconds === undefined
    ? { code }
    : { code, retryAfterSeconds };
}

@Injectable()
export class MockPhase00AuthRepo extends Phase00AuthRepo {
  private readonly options: MockPhase00AuthRepoOptions | null;
  private online: boolean;
  private fixedNowIso: ISODate | null = null;

  private readonly accountsById = new Map<string, AccountRecord>();
  private readonly accountsByEmail = new Map<string, AccountRecord>();
  private readonly memberships: WorkspaceMembership[] = [];
  private readonly workspaces = new Map<string, WorkspaceRecord>();
  private readonly invitations = new Map<string, InvitationRecord>();
  private readonly invitationByToken = new Map<string, InvitationRecord>();
  private readonly claimedInvitationTokens = new Set<string>();
  private readonly sessions = new Map<string, SessionRecord>();
  private currentSessionId: string | null = null;

  private readonly auditEvents: AuthAuditEvent[] = [];
  private readonly idempotentResults = new Map<
    string,
    AuthOperationResult<unknown>
  >();
  private readonly signInFailures = new Map<string, SignInFailureRecord>();
  private readonly signInCooldowns = new Map<string, ISODate>();
  private readonly signInLockoutEpisodes = new Map<string, number>();
  private readonly passwordResetRequests = new Map<string, number[]>();
  private readonly invitationReissueRequests = new Map<string, number[]>();

  private bootstrapState: FirstAdminBootstrapState = {
    status: 'AVAILABLE',
    completedAt: null,
    completedByUserId: null,
  };
  private bootstrapClaimed = false;

  private sessionCounter = 0;
  private invitationCounter = 0;
  private membershipCounter = 0;
  private userCounter = 0;
  private auditCounter = 0;

  constructor(
    @Optional()
    @Inject(MOCK_PHASE00_AUTH_OPTIONS)
    options: MockPhase00AuthRepoOptions | null = null,
  ) {
    super();
    this.options = options;
    this.online = options?.online ?? true;

    const seed = createMockPhase00AuthSeed(this.nowIso());
    for (const seedAccount of seed.accounts) {
      const account: AccountRecord = {
        ...seedAccount,
        passwordFailedAttempts: 0,
      };
      this.accountsById.set(account.id, account);
      this.accountsByEmail.set(account.email.toLowerCase(), account);
    }
    for (const seedMembership of seed.memberships) {
      this.memberships.push({ ...seedMembership });
    }
    for (const seedWorkspace of seed.workspaces) {
      this.workspaces.set(seedWorkspace.id, { ...seedWorkspace });
    }
    for (const seedInvitation of seed.invitations) {
      this.registerInvitation({ ...seedInvitation });
    }
  }

  // Mock-only simulation controls (not part of the repo contract) -----------

  get isOnline(): boolean {
    return this.online;
  }

  /** Simulates connectivity loss / restoration for `NET-01`/`NET-02`. */
  setOnline(online: boolean): void {
    this.online = online;
  }

  /** Pins the mock clock to a fixed instant (overrides `options.now`). */
  setMockNow(timestamp: ISODate | Date): void {
    this.fixedNowIso = this.normalizeTimestamp(timestamp);
  }

  /** Advances the mock clock by `milliseconds` from its current reading. */
  advanceMockTimeByMs(milliseconds: number): void {
    this.fixedNowIso = addAuthDurationMs(this.nowIso(), milliseconds);
  }

  /** Current verified session snapshot after lazy expiry/idle transitions. */
  mockCurrentSessionState(): AuthSessionState | null {
    const record = this.currentSession();
    return record ? this.toSessionState(record, this.nowIso()) : null;
  }

  /** Mock-only link token for a seeded/issued invitation. */
  mockInvitationTokenFor(invitationId: Id): string | null {
    return this.invitations.get(invitationId)?.token ?? null;
  }

  // Credential operations ----------------------------------------------------

  async signIn(
    input: EmailPasswordSignInInput,
    _opts?: RepoRequestOptions,
  ): Promise<EmailPasswordSignInResult> {
    const validated = parseOrThrowRepoError(
      EmailPasswordSignInInputSchema,
      input,
    );
    const now = this.nowIso();
    if (!this.online) {
      return { outcome: 'FAILED', error: authFailure('SERVICE_UNAVAILABLE') };
    }

    const cooldownRetryAfter = this.signInCooldownRetryAfter(
      validated.email,
      now,
    );
    if (cooldownRetryAfter !== null) {
      return {
        outcome: 'FAILED',
        error: authFailure('RATE_LIMITED', cooldownRetryAfter),
      };
    }

    const account = this.accountsByEmail.get(validated.email);
    const passwordValid =
      account !== undefined &&
      account.status === 'ACTIVE' &&
      (await this.verifyAccountPassword(account, validated.password));
    const activeMembership = account
      ? this.primaryActiveMembership(account.id)
      : null;
    const eligible =
      passwordValid &&
      account !== undefined &&
      (account.platformAdmin || activeMembership !== null);

    if (!eligible || account === undefined) {
      const failure = this.recordSignInFailure(validated.email, now);
      return {
        outcome: 'FAILED',
        error: failure.rateLimited
          ? authFailure('RATE_LIMITED', failure.retryAfterSeconds)
          : authFailure('INVALID_CREDENTIALS'),
      };
    }

    this.signInFailures.delete(validated.email);
    const session = this.createSession(
      account,
      account.platformAdmin ? 'MFA_PENDING' : 'ACTIVE',
      now,
    );
    this.currentSessionId = session.id;

    if (account.platformAdmin) {
      return {
        outcome: 'MFA_PENDING',
        session: this.toSessionState(session, now) as Extract<
          AuthSessionState,
          { status: 'MFA_PENDING' }
        >,
      };
    }
    return {
      outcome: 'AUTHENTICATED',
      session: this.toSessionState(session, now) as Extract<
        AuthSessionState,
        { status: 'ACTIVE' }
      >,
    };
  }

  async enrollTotp(
    input: EnrollTotpOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<TotpCredentialMetadata>> {
    const validated = parseOrThrowRepoError(
      EnrollTotpOperationInputSchema,
      input,
    );
    const stored = this.storedResult<TotpCredentialMetadata>(
      'enrollTotp',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const now = this.nowIso();
    const session = this.sessions.get(validated.sessionId);
    if (!session) return failed('UNAUTHENTICATED');
    const state = this.toSessionState(session, now);
    if (state.status === 'EXPIRED') return failed('SESSION_EXPIRED');
    if (state.status === 'REVOKED') return failed('SESSION_REVOKED');

    const account = this.accountsById.get(session.userId);
    const eligible =
      account !== undefined &&
      account.platformAdmin &&
      (state.status === 'MFA_PENDING' ||
        (state.status === 'ACTIVE' && account.platformAdmin));
    if (!eligible || account === undefined) return failed('FORBIDDEN');
    if (account.totpCode !== validated.code) {
      return failed('INVALID_OR_EXPIRED_PROOF');
    }

    if (account.totpStatus !== 'ENROLLED') {
      account.totpStatus = 'ENROLLED';
      account.totpEnrolledAt = account.totpEnrolledAt ?? now;
      this.recordAudit({
        operation: 'ADMIN_TOTP_ENROLLED',
        actor: this.globalAdminActor(account),
        workspaceId: null,
        targetType: 'ACCOUNT',
        targetId: account.id,
      });
    }

    const result = succeeded(
      TotpCredentialMetadataSchema.parse({
        userId: account.id,
        status: account.totpStatus,
        enrolledAt: account.totpEnrolledAt,
        updatedAt: now,
      }),
    );
    this.storeResult('enrollTotp', validated.idempotencyKey, result);
    return result;
  }

  async verifyTotpChallenge(
    input: VerifyTotpChallengeOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<TotpChallengeResult> {
    const validated = parseOrThrowRepoError(
      VerifyTotpChallengeOperationInputSchema,
      input,
    );
    if (!this.online) {
      return { outcome: 'FAILED', error: authFailure('SERVICE_UNAVAILABLE') };
    }

    const now = this.nowIso();
    const session = this.sessions.get(validated.sessionId);
    if (!session) {
      return {
        outcome: 'FAILED',
        error: authFailure('INVALID_OR_EXPIRED_PROOF'),
      };
    }
    const state = this.toSessionState(session, now);
    if (state.status === 'EXPIRED') {
      return { outcome: 'FAILED', error: authFailure('SESSION_EXPIRED') };
    }
    if (state.status === 'REVOKED') {
      return { outcome: 'FAILED', error: authFailure('SESSION_REVOKED') };
    }
    if (state.status !== 'MFA_PENDING') {
      return {
        outcome: 'FAILED',
        error: authFailure('INVALID_OR_EXPIRED_PROOF'),
      };
    }

    const account = this.accountsById.get(session.userId);
    if (
      !account ||
      !account.platformAdmin ||
      account.totpStatus !== 'ENROLLED'
    ) {
      // Unenrolled ADMINs cannot reach ACTIVE (AUTH-06); enroll first.
      return {
        outcome: 'FAILED',
        error: authFailure('INVALID_OR_EXPIRED_PROOF'),
      };
    }

    const cooldownRetryAfter = this.signInCooldownRetryAfter(
      account.email,
      now,
    );
    if (cooldownRetryAfter !== null) {
      return {
        outcome: 'FAILED',
        error: authFailure('RATE_LIMITED', cooldownRetryAfter),
      };
    }

    if (account.totpCode !== validated.code) {
      session.totpFailedAttempts += 1;
      if (session.totpFailedAttempts >= TOTP_MAX_FAILED_ATTEMPTS) {
        this.markSessionRevoked(session);
        const retryAfterSeconds = this.applySignInCooldown(account.email, now);
        return {
          outcome: 'FAILED',
          error: authFailure('RATE_LIMITED', retryAfterSeconds),
        };
      }
      return {
        outcome: 'FAILED',
        error: authFailure('INVALID_OR_EXPIRED_PROOF'),
      };
    }

    session.totpFailedAttempts = 0;
    session.status = 'ACTIVE';
    session.actor = this.globalAdminActor(account);
    session.activeWorkspaceId = null;
    session.lastActivityAt = now;
    this.currentSessionId = session.id;
    return {
      outcome: 'AUTHENTICATED',
      session: this.toSessionState(session, now) as Extract<
        AuthSessionState,
        { status: 'ACTIVE' }
      >,
    };
  }

  async changePassword(
    input: ChangePasswordOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<PasswordCredentialMetadata>> {
    const validated = parseOrThrowRepoError(
      ChangePasswordOperationInputSchema,
      input,
    );
    const stored = this.storedResult<PasswordCredentialMetadata>(
      'changePassword',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const resolution = this.resolveCurrentActor();
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const account = this.accountsById.get(resolution.context.actor.userId);
    if (!account) return failed('SESSION_REVOKED');

    const now = this.nowIso();
    const currentValid = await this.verifyAccountPassword(
      account,
      validated.currentPassword,
    );
    if (!currentValid) {
      account.passwordFailedAttempts += 1;
      return failed('INVALID_CREDENTIALS');
    }

    const { salt, hash } = await this.hashNewPassword(validated.newPassword);
    account.passwordSalt = salt;
    account.passwordHash = hash;
    account.passwordSetAt = account.passwordSetAt ?? now;
    account.passwordChangedAt = now;
    account.passwordFailedAttempts = 0;

    // SESS-05: a credential change invalidates every other session of
    // the account (other tabs/devices land on sign-in at their next
    // trusted check); the session that performed the change stays valid.
    const currentSessionId = this.currentSessionId;
    for (const session of this.sessions.values()) {
      if (
        session.userId === account.id &&
        session.id !== currentSessionId &&
        session.status !== 'REVOKED'
      ) {
        this.markSessionRevoked(session);
      }
    }

    this.recordAudit({
      operation: 'PASSWORD_CHANGED',
      actor: resolution.context.actor,
      workspaceId: this.actorWorkspaceId(resolution.context),
      targetType: 'ACCOUNT',
      targetId: account.id,
    });

    const result = succeeded(
      PasswordCredentialMetadataSchema.parse({
        userId: account.id,
        passwordSetAt: account.passwordSetAt,
        passwordChangedAt: account.passwordChangedAt,
        failedAttempts: account.passwordFailedAttempts,
        cooldownUntil: this.signInCooldowns.get(account.email) ?? null,
        updatedAt: now,
      }),
    );
    this.storeResult('changePassword', validated.idempotencyKey, result);
    return result;
  }

  async unlockPassword(
    input: UnlockPasswordOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<PasswordUnlockResult> {
    const validated = parseOrThrowRepoError(
      UnlockPasswordOperationInputSchema,
      input,
    );
    if (!this.online) {
      return { outcome: 'FAILED', error: authFailure('SERVICE_UNAVAILABLE') };
    }

    const now = this.nowIso();
    const session = this.sessions.get(validated.sessionId);
    if (!session) {
      return { outcome: 'FAILED', error: authFailure('INVALID_CREDENTIALS') };
    }
    const state = this.toSessionState(session, now);
    if (state.status === 'EXPIRED') {
      return { outcome: 'FAILED', error: authFailure('SESSION_EXPIRED') };
    }
    if (state.status === 'REVOKED') {
      return { outcome: 'FAILED', error: authFailure('SESSION_REVOKED') };
    }
    if (state.status !== 'LOCKED') {
      return { outcome: 'FAILED', error: authFailure('INVALID_CREDENTIALS') };
    }

    const account = this.accountsById.get(session.userId);
    if (!account || account.status !== 'ACTIVE') {
      this.markSessionRevoked(session);
      return { outcome: 'FAILED', error: authFailure('SESSION_REVOKED') };
    }
    if (!account.platformAdmin) {
      const actor = this.deriveActor(session);
      const membership =
        actor && actor.scope === 'WORKSPACE'
          ? this.findMembership(account.id, actor.workspaceId)
          : null;
      if (!membership || membership.status !== 'ACTIVE') {
        this.markSessionRevoked(session);
        return { outcome: 'FAILED', error: authFailure('SESSION_REVOKED') };
      }
    }

    const valid = await this.verifyAccountPassword(account, validated.password);
    if (!valid) {
      session.unlockFailedAttempts += 1;
      if (session.unlockFailedAttempts >= UNLOCK_MAX_FAILED_ATTEMPTS) {
        this.markSessionRevoked(session);
      }
      return { outcome: 'FAILED', error: authFailure('INVALID_CREDENTIALS') };
    }

    session.unlockFailedAttempts = 0;
    session.status = 'ACTIVE';
    session.lockedAt = null;
    session.lastActivityAt = now;
    this.currentSessionId = session.id;
    return {
      outcome: 'UNLOCKED',
      session: this.toSessionState(session, now) as Extract<
        AuthSessionState,
        { status: 'ACTIVE' }
      >,
    };
  }

  // Session lifecycle --------------------------------------------------------

  async lockSession(
    input: LockSessionOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<LockedSessionState>> {
    const validated = parseOrThrowRepoError(
      LockSessionOperationInputSchema,
      input,
    );
    const stored = this.storedResult<LockedSessionState>(
      'lockSession',
      validated.idempotencyKey,
    );
    if (stored) return stored;

    const now = this.nowIso();
    const session = this.sessions.get(validated.sessionId);
    if (!session) return failed('UNAUTHENTICATED');
    const state = this.toSessionState(session, now);
    if (state.status === 'LOCKED') {
      const result = succeeded(
        state as Extract<AuthSessionState, { status: 'LOCKED' }>,
      );
      this.storeResult('lockSession', validated.idempotencyKey, result);
      return result;
    }
    if (state.status === 'EXPIRED') return failed('SESSION_EXPIRED');
    if (state.status === 'REVOKED') return failed('SESSION_REVOKED');
    if (state.status !== 'ACTIVE') return failed('UNAUTHENTICATED');
    if (validated.sessionId !== this.currentSessionId) {
      return failed('FORBIDDEN');
    }
    const account = this.accountsById.get(session.userId);
    if (!account || account.status !== 'ACTIVE') {
      this.markSessionRevoked(session);
      return failed('SESSION_REVOKED');
    }

    session.status = 'LOCKED';
    session.lockedAt = now;
    const result = succeeded(
      this.toSessionState(session, now) as Extract<
        AuthSessionState,
        { status: 'LOCKED' }
      >,
    );
    this.storeResult('lockSession', validated.idempotencyKey, result);
    return result;
  }

  async signOut(
    input: SignOutOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<UnauthenticatedSessionState>> {
    const validated = parseOrThrowRepoError(SignOutOperationInputSchema, input);
    const stored = this.storedResult<UnauthenticatedSessionState>(
      'signOut',
      validated.idempotencyKey,
    );
    if (stored) return stored;

    const session = this.sessions.get(validated.sessionId);
    if (!session) return failed('UNAUTHENTICATED');
    this.toSessionState(session, this.nowIso());
    session.signedOut = true;
    if (
      session.status === 'ACTIVE' ||
      session.status === 'LOCKED' ||
      session.status === 'MFA_PENDING'
    ) {
      session.status = 'REVOKED';
    }
    if (this.currentSessionId === session.id) {
      this.currentSessionId = null;
    }
    const result = succeeded<UnauthenticatedSessionState>({
      status: 'UNAUTHENTICATED',
    });
    this.storeResult('signOut', validated.idempotencyKey, result);
    return result;
  }

  async readSession(
    input: ReadSessionOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>> {
    const validated = parseOrThrowRepoError(
      ReadSessionOperationInputSchema,
      input,
    );
    const session = this.sessions.get(validated.sessionId);
    if (!session) return failed('UNAUTHENTICATED');
    // Reads return the retained snapshot even while offline; granting
    // access still requires the online checks in the other operations.
    return succeeded(this.toSessionState(session, this.nowIso()));
  }

  async refreshSession(
    input: RefreshSessionOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>> {
    const validated = parseOrThrowRepoError(
      RefreshSessionOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AuthSessionState>(
      'refreshSession',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const now = this.nowIso();
    const session = this.sessions.get(validated.sessionId);
    if (!session) return failed('UNAUTHENTICATED');
    const state = this.toSessionState(session, now);

    switch (state.status) {
      case 'UNAUTHENTICATED':
        return failed('UNAUTHENTICATED');
      case 'EXPIRED':
        return failed('SESSION_EXPIRED');
      case 'REVOKED':
        return failed('SESSION_REVOKED');
      case 'MFA_PENDING': {
        const result = succeeded(state);
        this.storeResult('refreshSession', validated.idempotencyKey, result);
        return result;
      }
      case 'ACTIVE':
      case 'LOCKED': {
        const account = this.accountsById.get(session.userId);
        const actor = this.deriveActor(session);
        const membershipActive =
          !actor ||
          actor.scope === 'GLOBAL' ||
          this.findMembership(account?.id ?? '', actor.workspaceId)?.status ===
            'ACTIVE';
        if (!account || account.status !== 'ACTIVE' || !membershipActive) {
          this.markSessionRevoked(session);
          return failed('SESSION_REVOKED');
        }
        if (state.status === 'ACTIVE') {
          session.lastActivityAt = now;
        }
        const result = succeeded(this.toSessionState(session, now));
        this.storeResult('refreshSession', validated.idempotencyKey, result);
        return result;
      }
    }
  }

  async revokeSession(
    input: RevokeSessionOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<RevokedSessionState>> {
    const validated = parseOrThrowRepoError(
      RevokeSessionOperationInputSchema,
      input,
    );
    const stored = this.storedResult<RevokedSessionState>(
      'revokeSession',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const target = this.sessions.get(validated.sessionId);
    if (!target) return failed('FORBIDDEN');

    const resolution = this.resolveCurrentActor();
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }

    const targetMembership =
      resolution.context.actor.scope === 'WORKSPACE'
        ? this.findMembership(
            target.userId,
            resolution.context.actor.workspaceId,
          )
        : target.activeWorkspaceId
          ? this.findMembership(target.userId, target.activeWorkspaceId)
          : null;
    const decision = authorizeAuthAction({
      actorContext: resolution.context,
      action: 'REVOKE_SESSION',
      targetUserId: target.userId,
      targetMembership,
    });
    if (!decision.allowed) return failed(decision.code);

    const now = this.nowIso();
    const targetState = this.toSessionState(target, now);
    const expectation = evaluateStateExpectation({
      currentStatus: targetState.status,
      currentUpdatedAt: null,
      expectation: {
        idempotencyKey: validated.idempotencyKey,
        expectedStatus: validated.expectedStatus,
      },
      appliedStatus: 'REVOKED',
    });
    if (expectation.outcome === 'CONFLICT') return failed('CONFLICT');
    if (expectation.outcome === 'ALREADY_APPLIED') {
      const result = succeeded(
        RevokedSessionStateSchema.parse(this.toSessionState(target, now)),
      );
      this.storeResult('revokeSession', validated.idempotencyKey, result);
      return result;
    }

    this.markSessionRevoked(target);
    if (decision.auditRequired) {
      this.recordAudit({
        operation: 'SESSION_REVOKED',
        actor: resolution.context.actor,
        workspaceId:
          resolution.context.actor.scope === 'WORKSPACE'
            ? resolution.context.actor.workspaceId
            : target.activeWorkspaceId,
        targetType: 'SESSION',
        targetId: target.id,
      });
    }
    const result = succeeded(
      RevokedSessionStateSchema.parse(this.toSessionState(target, now)),
    );
    this.storeResult('revokeSession', validated.idempotencyKey, result);
    return result;
  }

  // Bootstrap and invitations ------------------------------------------------

  async bootstrapFirstAdmin(
    input: BootstrapFirstAdminOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<FirstAdminBootstrapState>> {
    const validated = parseOrThrowRepoError(
      BootstrapFirstAdminOperationInputSchema,
      input,
    );
    const stored = this.storedResult<FirstAdminBootstrapState>(
      'bootstrapFirstAdmin',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');
    if (this.bootstrapClaimed || this.bootstrapState.status === 'COMPLETED') {
      return failed('CONFLICT');
    }
    if (this.accountsByEmail.has(validated.email)) {
      return failed('CONFLICT');
    }

    // Claimed synchronously before the first await so concurrent calls
    // cannot both bootstrap an ADMIN (CONC-03).
    this.bootstrapClaimed = true;
    const now = this.nowIso();
    const { salt, hash } = await this.hashNewPassword(validated.password);

    const account: AccountRecord = {
      id: BOOTSTRAP_ADMIN_USER_ID,
      email: validated.email,
      status: 'ACTIVE',
      platformAdmin: true,
      passwordSalt: salt,
      passwordHash: hash,
      passwordIterations: PBKDF2_ITERATIONS,
      passwordSetAt: now,
      passwordChangedAt: null,
      passwordFailedAttempts: 0,
      totpStatus: 'NOT_ENROLLED',
      totpEnrolledAt: null,
      totpCode: MOCK_PHASE00_TOTP_CODE,
      createdAt: now,
    };
    this.accountsById.set(account.id, account);
    this.accountsByEmail.set(account.email, account);
    this.bootstrapState = {
      status: 'COMPLETED',
      completedAt: now,
      completedByUserId: account.id,
    };

    const session = this.createSession(account, 'MFA_PENDING', now);
    this.currentSessionId = session.id;
    this.recordAudit({
      operation: 'ADMIN_BOOTSTRAP_COMPLETED',
      actor: null,
      workspaceId: null,
      targetType: 'BOOTSTRAP',
      targetId: account.id,
    });

    const result = succeeded(cloneValue(this.bootstrapState));
    this.storeResult('bootstrapFirstAdmin', validated.idempotencyKey, result);
    return result;
  }

  async issueInvitation(
    input: IssueInvitationOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>> {
    const validated = parseOrThrowRepoError(
      IssueInvitationOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AuthInvitation>(
      'issueInvitation',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const now = this.nowIso();
    const workspace = this.workspaces.get(validated.workspaceId);
    if (!workspace) return failed('FORBIDDEN');

    const resolution = this.resolveCurrentActor(validated.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const { actor } = resolution.context;

    if (
      validated.purpose === 'WORKSPACE_MEMBER' &&
      workspace.onboardingStatus === 'PENDING'
    ) {
      return failed('FORBIDDEN');
    }
    if (
      validated.purpose === 'INITIAL_WORKSPACE_OWNER' &&
      workspace.onboardingStatus !== 'PENDING'
    ) {
      return failed('CONFLICT');
    }
    if (
      validated.purpose === 'INITIAL_WORKSPACE_OWNER' &&
      actor.scope !== 'GLOBAL'
    ) {
      return failed('FORBIDDEN');
    }

    const decision = authorizeAuthAction({
      actorContext: resolution.context,
      action: 'INVITE_WORKSPACE_MEMBER',
      targetWorkspaceId: validated.workspaceId,
    });
    if (!decision.allowed) return failed(decision.code);

    for (const invitation of this.invitations.values()) {
      this.lazyExpireInvitation(invitation, now);
    }
    const existingAccount = this.accountsByEmail.get(validated.email);
    if (existingAccount && existingAccount.status === 'ACTIVE') {
      return failed('CONFLICT');
    }
    const pendingDuplicate = [...this.invitations.values()].some(
      (invitation) =>
        invitation.email === validated.email &&
        invitation.workspaceId === validated.workspaceId &&
        invitation.status === 'PENDING',
    );
    if (pendingDuplicate) return failed('CONFLICT');

    const invitation = this.createInvitation(
      {
        email: validated.email,
        workspaceId: validated.workspaceId,
        purpose: validated.purpose,
        invitedRole: validated.invitedRole,
        invitedByUserId: actor.userId,
      },
      now,
    );
    this.recordAudit({
      operation: 'INVITATION_ISSUED',
      actor,
      workspaceId: validated.workspaceId,
      targetType: 'INVITATION',
      targetId: invitation.id,
    });

    const result = succeeded(this.toPublicInvitation(invitation));
    this.storeResult('issueInvitation', validated.idempotencyKey, result);
    return result;
  }

  async revokeInvitation(
    input: RevokeInvitationOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>> {
    const validated = parseOrThrowRepoError(
      RevokeInvitationOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AuthInvitation>(
      'revokeInvitation',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const invitation = this.invitations.get(validated.invitationId);
    if (!invitation) return failed('FORBIDDEN');

    const resolution = this.resolveCurrentActor(invitation.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    if (!this.canManageInvitation(resolution.context.actor, invitation)) {
      return failed('FORBIDDEN');
    }

    const now = this.nowIso();
    this.lazyExpireInvitation(invitation, now);
    const expectation = evaluateStateExpectation({
      currentStatus: invitation.status,
      currentUpdatedAt: invitation.updatedAt,
      expectation: {
        idempotencyKey: validated.idempotencyKey,
        expectedStatus: validated.expectedStatus,
        expectedUpdatedAt: validated.expectedUpdatedAt,
      },
      appliedStatus: 'REVOKED',
    });
    if (expectation.outcome === 'CONFLICT') return failed('CONFLICT');
    if (expectation.outcome === 'ALREADY_APPLIED') {
      const result = succeeded(this.toPublicInvitation(invitation));
      this.storeResult('revokeInvitation', validated.idempotencyKey, result);
      return result;
    }

    invitation.status = 'REVOKED';
    invitation.revokedAt = now;
    invitation.updatedAt = now;
    this.recordAudit({
      operation: 'INVITATION_REVOKED',
      actor: resolution.context.actor,
      workspaceId: invitation.workspaceId,
      targetType: 'INVITATION',
      targetId: invitation.id,
    });
    const result = succeeded(this.toPublicInvitation(invitation));
    this.storeResult('revokeInvitation', validated.idempotencyKey, result);
    return result;
  }

  async reissueInvitation(
    input: ReissueInvitationOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>> {
    const validated = parseOrThrowRepoError(
      ReissueInvitationOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AuthInvitation>(
      'reissueInvitation',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const previous = this.invitations.get(validated.invitationId);
    if (!previous) return failed('FORBIDDEN');

    const resolution = this.resolveCurrentActor(previous.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    if (!this.canManageInvitation(resolution.context.actor, previous)) {
      return failed('FORBIDDEN');
    }

    const now = this.nowIso();
    this.lazyExpireInvitation(previous, now);
    const expectation = evaluateStateExpectation({
      currentStatus: previous.status,
      currentUpdatedAt: previous.updatedAt,
      expectation: {
        idempotencyKey: validated.idempotencyKey,
        expectedStatus: validated.expectedStatus,
        expectedUpdatedAt: validated.expectedUpdatedAt,
      },
      appliedStatus: 'REVOKED',
    });
    if (expectation.outcome === 'CONFLICT') return failed('CONFLICT');
    if (
      expectation.outcome === 'ALREADY_APPLIED' ||
      (previous.status !== 'PENDING' && previous.status !== 'EXPIRED')
    ) {
      return failed('CONFLICT');
    }

    const retryAfterSeconds = this.invitationReissueRetryAfter(
      previous.email,
      now,
    );
    if (retryAfterSeconds !== null) {
      return failed('RATE_LIMITED', retryAfterSeconds);
    }
    this.recordReissueRequest(previous.email, now);

    const wasPending = previous.status === 'PENDING';
    if (wasPending) {
      previous.status = 'REVOKED';
      previous.revokedAt = now;
      previous.updatedAt = now;
    }

    const replacement = this.createInvitation(
      {
        email: previous.email,
        workspaceId: previous.workspaceId,
        purpose: previous.purpose,
        invitedRole: previous.invitedRole,
        invitedByUserId: resolution.context.actor.userId,
      },
      now,
    );
    if (wasPending) {
      this.recordAudit({
        operation: 'INVITATION_REVOKED',
        actor: resolution.context.actor,
        workspaceId: previous.workspaceId,
        targetType: 'INVITATION',
        targetId: previous.id,
      });
    }
    this.recordAudit({
      operation: 'INVITATION_REISSUED',
      actor: resolution.context.actor,
      workspaceId: replacement.workspaceId,
      targetType: 'INVITATION',
      targetId: replacement.id,
      metadata: { supersedesInvitationId: previous.id },
    });

    const result = succeeded(this.toPublicInvitation(replacement));
    this.storeResult('reissueInvitation', validated.idempotencyKey, result);
    return result;
  }

  async consumeInvitation(
    input: ConsumeInvitationOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>> {
    const validated = parseOrThrowRepoError(
      ConsumeInvitationOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AuthSessionState>(
      'consumeInvitation',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const now = this.nowIso();
    const invitation = this.invitationByToken.get(validated.invitationToken);
    if (!invitation) return failed('INVALID_OR_EXPIRED_PROOF');
    // Claimed synchronously, before the first await, so two concurrent
    // consumes of the same link cannot both succeed (CONC-03).
    if (this.claimedInvitationTokens.has(invitation.token)) {
      return failed('INVALID_OR_EXPIRED_PROOF');
    }
    this.claimedInvitationTokens.add(invitation.token);

    try {
      this.lazyExpireInvitation(invitation, now);
      if (
        invitation.status !== 'PENDING' ||
        invitation.email !== validated.email
      ) {
        return failed('INVALID_OR_EXPIRED_PROOF');
      }

      const workspace = this.workspaces.get(invitation.workspaceId);
      if (!workspace) return failed('INVALID_OR_EXPIRED_PROOF');
      if (
        invitation.purpose === 'WORKSPACE_MEMBER' &&
        workspace.onboardingStatus !== 'ACTIVE'
      ) {
        return failed('FORBIDDEN');
      }

      const existingAccount = this.accountsByEmail.get(validated.email);
      if (existingAccount && existingAccount.status !== 'PENDING_ACTIVATION') {
        return failed('INVALID_OR_EXPIRED_PROOF');
      }

      const { salt, hash } = await this.hashNewPassword(validated.password);

      invitation.status = 'CONSUMED';
      invitation.consumedAt = now;
      invitation.updatedAt = now;

      let account = existingAccount;
      if (!account) {
        this.userCounter += 1;
        account = {
          id: `phase00-user-${this.userCounter}`,
          email: validated.email,
          status: 'ACTIVE',
          platformAdmin: false,
          passwordSalt: salt,
          passwordHash: hash,
          passwordIterations: PBKDF2_ITERATIONS,
          passwordSetAt: now,
          passwordChangedAt: null,
          passwordFailedAttempts: 0,
          totpStatus: 'NOT_ENROLLED',
          totpEnrolledAt: null,
          totpCode: null,
          createdAt: now,
        };
        this.accountsById.set(account.id, account);
        this.accountsByEmail.set(account.email, account);
      } else {
        account.status = 'ACTIVE';
        account.passwordSalt = salt;
        account.passwordHash = hash;
        account.passwordIterations = PBKDF2_ITERATIONS;
        account.passwordSetAt = account.passwordSetAt ?? now;
        account.passwordFailedAttempts = 0;
      }

      let membership = this.findMembership(account.id, invitation.workspaceId);
      if (!membership) {
        this.membershipCounter += 1;
        membership = WorkspaceMembershipSchema.parse({
          id: `phase00-membership-${this.membershipCounter}`,
          userId: account.id,
          workspaceId: invitation.workspaceId,
          role: invitation.invitedRole,
          status: 'ACTIVE',
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        });
        this.memberships.push(membership);
      } else {
        membership.role = invitation.invitedRole;
        membership.status = 'ACTIVE';
        membership.joinedAt = membership.joinedAt ?? now;
        membership.updatedAt = now;
      }

      const actor: ActorRef = {
        scope: 'WORKSPACE',
        userId: account.id,
        email: account.email,
        workspaceId: invitation.workspaceId,
        workspaceRole: membership.role,
      };

      this.recordAudit({
        operation: 'INVITATION_CONSUMED',
        actor,
        workspaceId: invitation.workspaceId,
        targetType: 'INVITATION',
        targetId: invitation.id,
      });
      this.recordAudit({
        operation: 'ACCOUNT_ACTIVATED',
        actor,
        workspaceId: invitation.workspaceId,
        targetType: 'ACCOUNT',
        targetId: account.id,
      });
      this.recordAudit({
        operation: 'MEMBERSHIP_ACTIVATED',
        actor,
        workspaceId: invitation.workspaceId,
        targetType: 'MEMBERSHIP',
        targetId: membership.id,
      });
      if (
        invitation.purpose === 'INITIAL_WORKSPACE_OWNER' &&
        workspace.onboardingStatus === 'PENDING'
      ) {
        workspace.onboardingStatus = 'ACTIVE';
        workspace.updatedAt = now;
        this.recordAudit({
          operation: 'WORKSPACE_ACTIVATED',
          actor,
          workspaceId: workspace.id,
          targetType: 'WORKSPACE',
          targetId: workspace.id,
        });
      }

      const session = this.createSession(account, 'ACTIVE', now);
      this.currentSessionId = session.id;
      const result = succeeded(this.toSessionState(session, now));
      this.storeResult('consumeInvitation', validated.idempotencyKey, result);
      return result;
    } finally {
      this.claimedInvitationTokens.delete(invitation.token);
    }
  }

  // Recovery and privileged administration -----------------------------------

  async requestPasswordReset(
    input: PasswordResetRequestInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    const validated = parseOrThrowRepoError(
      PasswordResetRequestInputSchema,
      input,
    );
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const now = this.nowIso();
    if (this.recordPasswordResetRequest(validated.email, now)) {
      const account = this.accountsByEmail.get(validated.email);
      if (account) {
        const membership = this.membershipsForUser(account.id)[0];
        this.recordAudit({
          operation: 'PASSWORD_RESET_INITIATED',
          actor: null,
          workspaceId: membership?.workspaceId ?? null,
          targetType: 'ACCOUNT',
          targetId: account.id,
        });
      }
    }
    // Anti-enumeration: the outcome is identical whether or not the
    // account exists, and excess requests are silently suppressed.
    return succeeded(AcceptedOperationSchema.parse({ accepted: true }));
  }

  async initiateAdminPasswordReset(
    input: InitiateAdminPasswordResetOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    const validated = parseOrThrowRepoError(
      InitiateAdminPasswordResetOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AcceptedOperation>(
      'initiateAdminPasswordReset',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const resolution = this.resolveCurrentActor();
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const decision = authorizeAuthAction({
      actorContext: resolution.context,
      action: 'INITIATE_PASSWORD_RESET',
    });
    if (!decision.allowed) return failed(decision.code);

    const target = this.accountsById.get(validated.targetUserId);
    if (!target) return failed('FORBIDDEN');

    this.recordAudit({
      operation: 'PASSWORD_RESET_INITIATED',
      actor: resolution.context.actor,
      workspaceId: this.actorWorkspaceId(resolution.context),
      targetType: 'ACCOUNT',
      targetId: target.id,
    });
    const result = succeeded(AcceptedOperationSchema.parse({ accepted: true }));
    this.storeResult(
      'initiateAdminPasswordReset',
      validated.idempotencyKey,
      result,
    );
    return result;
  }

  async transferWorkspaceAccess(
    input: TransferWorkspaceAccessOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>> {
    const validated = parseOrThrowRepoError(
      TransferWorkspaceAccessOperationInputSchema,
      input,
    );
    const stored = this.storedResult<WorkspaceMembership>(
      'transferWorkspaceAccess',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const workspace = this.workspaces.get(validated.workspaceId);
    if (!workspace) return failed('FORBIDDEN');

    const resolution = this.resolveCurrentActor(validated.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    if (workspace.onboardingStatus === 'PENDING') return failed('FORBIDDEN');

    const targetAccount = this.accountsById.get(validated.toUserId);
    if (!targetAccount || targetAccount.status !== 'ACTIVE') {
      return failed('FORBIDDEN');
    }

    const decision = authorizeAuthAction({
      actorContext: resolution.context,
      action: 'TRANSFER_WORKSPACE_ACCESS',
      targetWorkspaceId: validated.workspaceId,
      targetUserId: validated.toUserId,
      targetRole: validated.role,
      workspaceTransfersAllowed: workspace.transfersAllowed,
    });
    if (!decision.allowed) return failed(decision.code);

    const now = this.nowIso();
    let membership = this.findMembership(
      validated.toUserId,
      validated.workspaceId,
    );
    if (validated.expectedStatus !== undefined) {
      if (!membership) return failed('CONFLICT');
      const expectation = evaluateStateExpectation({
        currentStatus: membership.status,
        currentUpdatedAt: membership.updatedAt,
        expectation: {
          idempotencyKey: validated.idempotencyKey,
          expectedStatus: validated.expectedStatus,
          expectedUpdatedAt: validated.expectedUpdatedAt,
        },
        appliedStatus: 'ACTIVE',
      });
      if (expectation.outcome === 'CONFLICT') return failed('CONFLICT');
      if (
        expectation.outcome === 'ALREADY_APPLIED' &&
        (validated.expectedStatus !== membership.status ||
          (validated.expectedUpdatedAt !== undefined &&
            validated.expectedUpdatedAt !== membership.updatedAt))
      ) {
        return failed('CONFLICT');
      }
    } else if (
      validated.expectedUpdatedAt !== undefined &&
      membership &&
      validated.expectedUpdatedAt !== membership.updatedAt
    ) {
      return failed('CONFLICT');
    }

    const created = !membership;
    if (!membership) {
      this.membershipCounter += 1;
      membership = WorkspaceMembershipSchema.parse({
        id: `phase00-membership-${this.membershipCounter}`,
        userId: validated.toUserId,
        workspaceId: validated.workspaceId,
        role: validated.role,
        status: 'ACTIVE',
        joinedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      this.memberships.push(membership);
    } else {
      membership.role = validated.role;
      membership.status = 'ACTIVE';
      membership.joinedAt = membership.joinedAt ?? now;
      membership.updatedAt = now;
    }

    if (created) {
      this.recordAudit({
        operation: 'MEMBERSHIP_CREATED',
        actor: resolution.context.actor,
        workspaceId: validated.workspaceId,
        targetType: 'MEMBERSHIP',
        targetId: membership.id,
      });
    }
    this.recordAudit({
      operation: 'WORKSPACE_ACCESS_TRANSFERRED',
      actor: resolution.context.actor,
      workspaceId: validated.workspaceId,
      targetType: 'MEMBERSHIP',
      targetId: membership.id,
      metadata: { toUserId: validated.toUserId, role: validated.role },
    });

    const result = succeeded(WorkspaceMembershipSchema.parse(membership));
    this.storeResult(
      'transferWorkspaceAccess',
      validated.idempotencyKey,
      result,
    );
    return result;
  }

  async updateWorkspaceTransferPermission(
    input: UpdateWorkspaceTransferPermissionOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    const validated = parseOrThrowRepoError(
      UpdateWorkspaceTransferPermissionOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AcceptedOperation>(
      'updateWorkspaceTransferPermission',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const workspace = this.workspaces.get(validated.workspaceId);
    if (!workspace) return failed('FORBIDDEN');

    const resolution = this.resolveCurrentActor(validated.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    if (workspace.onboardingStatus === 'PENDING') return failed('FORBIDDEN');

    const decision = authorizeAuthAction({
      actorContext: resolution.context,
      action: 'UPDATE_TRANSFER_PERMISSION',
      targetWorkspaceId: validated.workspaceId,
    });
    if (!decision.allowed) return failed(decision.code);

    const now = this.nowIso();
    workspace.transfersAllowed = validated.transfersAllowed;
    workspace.updatedAt = now;
    this.recordAudit({
      operation: 'WORKSPACE_TRANSFER_PERMISSION_UPDATED',
      actor: resolution.context.actor,
      workspaceId: validated.workspaceId,
      targetType: 'WORKSPACE',
      targetId: validated.workspaceId,
      metadata: { transfersAllowed: validated.transfersAllowed },
    });
    const result = succeeded(AcceptedOperationSchema.parse({ accepted: true }));
    this.storeResult(
      'updateWorkspaceTransferPermission',
      validated.idempotencyKey,
      result,
    );
    return result;
  }

  async recoverAdminSupport(
    input: RecoverAdminSupportOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    const validated = parseOrThrowRepoError(
      RecoverAdminSupportOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AcceptedOperation>(
      'recoverAdminSupport',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const resolution = this.resolveCurrentActor();
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const decision = authorizeAuthAction({
      actorContext: resolution.context,
      action: 'ADMIN_SUPPORT_RECOVERY',
      targetUserId: validated.targetAdminUserId,
      approverUserId: validated.approverUserId,
    });
    if (!decision.allowed) return failed(decision.code);

    const target = this.accountsById.get(validated.targetAdminUserId);
    const approver = this.accountsById.get(validated.approverUserId);
    if (
      !target ||
      !target.platformAdmin ||
      !approver ||
      !approver.platformAdmin ||
      approver.status !== 'ACTIVE'
    ) {
      return failed('FORBIDDEN');
    }

    const reinstated = target.status !== 'ACTIVE';
    if (reinstated) {
      target.status = 'ACTIVE';
    }
    this.recordAudit({
      operation: 'ADMIN_SUPPORT_RECOVERY_COMPLETED',
      actor: resolution.context.actor,
      workspaceId: null,
      targetType: 'ACCOUNT',
      targetId: target.id,
      metadata: { approverUserId: validated.approverUserId },
    });
    if (reinstated) {
      this.recordAudit({
        operation: 'ACCOUNT_REINSTATED',
        actor: resolution.context.actor,
        workspaceId: null,
        targetType: 'ACCOUNT',
        targetId: target.id,
      });
    }
    const result = succeeded(AcceptedOperationSchema.parse({ accepted: true }));
    this.storeResult('recoverAdminSupport', validated.idempotencyKey, result);
    return result;
  }

  async suspendMembership(
    input: SuspendMembershipOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>> {
    const validated = parseOrThrowRepoError(
      SuspendMembershipOperationInputSchema,
      input,
    );
    return this.transitionMembership(validated, 'SUSPEND');
  }

  async revokeMembership(
    input: RevokeMembershipOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>> {
    const validated = parseOrThrowRepoError(
      RevokeMembershipOperationInputSchema,
      input,
    );
    return this.transitionMembership(validated, 'REVOKE');
  }

  async revokeAccountAccess(
    input: RevokeAccountAccessOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    const validated = parseOrThrowRepoError(
      RevokeAccountAccessOperationInputSchema,
      input,
    );
    const stored = this.storedResult<AcceptedOperation>(
      'revokeAccountAccess',
      validated.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const resolution = this.resolveCurrentActor();
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const decision = authorizeAuthAction({
      actorContext: resolution.context,
      action: 'REVOKE_ACCOUNT_ACCESS',
    });
    if (!decision.allowed) return failed(decision.code);

    const target = this.accountsById.get(validated.userId);
    if (!target || target.id === resolution.context.actor.userId) {
      return failed('FORBIDDEN');
    }

    const alreadyRevoked = target.status === 'REVOKED';
    target.status = 'REVOKED';
    for (const session of this.sessions.values()) {
      if (session.userId === target.id) {
        this.markSessionRevoked(session);
      }
    }
    if (!alreadyRevoked) {
      this.recordAudit({
        operation: 'ACCOUNT_REVOKED',
        actor: resolution.context.actor,
        workspaceId: null,
        targetType: 'ACCOUNT',
        targetId: target.id,
      });
    }
    const result = succeeded(AcceptedOperationSchema.parse({ accepted: true }));
    this.storeResult('revokeAccountAccess', validated.idempotencyKey, result);
    return result;
  }

  // Tenant-safe queries ------------------------------------------------------

  async listWorkspaceMemberships(
    query: WorkspaceMembershipQuery,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembershipPage>> {
    const validated = parseOrThrowRepoError(
      WorkspaceMembershipQuerySchema,
      query,
    );
    if (!this.online) return failed('SERVICE_UNAVAILABLE');
    const resolution = this.resolveCurrentActor(validated.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const tenant = authorizeAuthTenantQuery(
      resolution.context,
      validated.workspaceId,
    );
    if (!tenant.allowed) return failed(tenant.code);
    if (this.isPendingWorkspaceActor(resolution.context)) {
      return failed('FORBIDDEN');
    }

    const filtered = this.memberships
      .filter(
        (membership) =>
          (validated.workspaceId === null ||
            membership.workspaceId === validated.workspaceId) &&
          (validated.status === undefined ||
            membership.status === validated.status) &&
          (validated.role === undefined ||
            membership.role === validated.role) &&
          (validated.userId === undefined ||
            membership.userId === validated.userId),
      )
      .map((membership) => WorkspaceMembershipSchema.parse(membership))
      .sort((a, b) =>
        a.createdAt === b.createdAt
          ? a.id.localeCompare(b.id)
          : a.createdAt.localeCompare(b.createdAt),
      );
    return succeeded(
      this.paginate(filtered, validated.cursor, validated.limit),
    );
  }

  async listInvitations(
    query: AuthInvitationQuery,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitationPage>> {
    const validated = parseOrThrowRepoError(AuthInvitationQuerySchema, query);
    if (!this.online) return failed('SERVICE_UNAVAILABLE');
    const resolution = this.resolveCurrentActor(validated.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const tenant = authorizeAuthTenantQuery(
      resolution.context,
      validated.workspaceId,
    );
    if (!tenant.allowed) return failed(tenant.code);
    if (this.isPendingWorkspaceActor(resolution.context)) {
      return failed('FORBIDDEN');
    }

    const now = this.nowIso();
    for (const invitation of this.invitations.values()) {
      this.lazyExpireInvitation(invitation, now);
    }
    const filtered = [...this.invitations.values()]
      .filter(
        (invitation) =>
          (validated.workspaceId === null ||
            invitation.workspaceId === validated.workspaceId) &&
          (validated.status === undefined ||
            invitation.status === validated.status) &&
          (validated.purpose === undefined ||
            invitation.purpose === validated.purpose) &&
          (validated.invitedRole === undefined ||
            invitation.invitedRole === validated.invitedRole) &&
          (validated.email === undefined ||
            invitation.email === validated.email),
      )
      .map((invitation) => this.toPublicInvitation(invitation))
      .sort((a, b) =>
        a.issuedAt === b.issuedAt
          ? a.id.localeCompare(b.id)
          : a.issuedAt.localeCompare(b.issuedAt),
      );
    return succeeded(
      this.paginate(filtered, validated.cursor, validated.limit),
    );
  }

  async listAuthAuditEvents(
    query: AuthAuditQuery,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthAuditPage>> {
    const validated = parseOrThrowRepoError(AuthAuditQuerySchema, query);
    if (!this.online) return failed('SERVICE_UNAVAILABLE');
    const resolution = this.resolveCurrentActor(validated.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const tenant = authorizeAuthTenantQuery(
      resolution.context,
      validated.workspaceId,
    );
    if (!tenant.allowed) return failed(tenant.code);
    if (this.isPendingWorkspaceActor(resolution.context)) {
      return failed('FORBIDDEN');
    }

    const filtered = this.auditEvents
      .filter(
        (event) =>
          (validated.workspaceId === null ||
            event.workspaceId === validated.workspaceId) &&
          (validated.operation === undefined ||
            event.operation === validated.operation) &&
          (validated.targetType === undefined ||
            event.targetType === validated.targetType) &&
          (validated.targetId === undefined ||
            event.targetId === validated.targetId) &&
          (validated.actorUserId === undefined ||
            event.actor?.userId === validated.actorUserId) &&
          (validated.fromTimestamp === undefined ||
            event.serverTimestamp >= validated.fromTimestamp) &&
          (validated.toTimestamp === undefined ||
            event.serverTimestamp <= validated.toTimestamp),
      )
      .map((event) => AuthAuditEventSchema.parse(event))
      .sort((a, b) => a.serverTimestamp.localeCompare(b.serverTimestamp));
    return succeeded(
      this.paginate(filtered, validated.cursor, validated.limit),
    );
  }

  // Internal helpers ---------------------------------------------------------

  private normalizeTimestamp(timestamp: ISODate | Date): ISODate {
    const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
    return date.toISOString();
  }

  private nowIso(): ISODate {
    if (this.fixedNowIso !== null) return this.fixedNowIso;
    const fromOptions = this.options?.now?.();
    return this.normalizeTimestamp(fromOptions ?? new Date());
  }

  private currentSession(): SessionRecord | null {
    return this.currentSessionId
      ? (this.sessions.get(this.currentSessionId) ?? null)
      : null;
  }

  private globalAdminActor(account: AccountRecord): ActorRef {
    return {
      scope: 'GLOBAL',
      userId: account.id,
      email: account.email,
      platformRole: 'ADMIN',
    };
  }

  private actorWorkspaceId(context: ActorContext): WorkspaceId | null {
    return context.actor.scope === 'WORKSPACE'
      ? context.actor.workspaceId
      : null;
  }

  private isPendingWorkspaceActor(context: ActorContext): boolean {
    return (
      context.actor.scope === 'WORKSPACE' &&
      this.workspaces.get(context.actor.workspaceId)?.onboardingStatus ===
        'PENDING'
    );
  }

  private findMembership(
    userId: string,
    workspaceId: WorkspaceId,
  ): WorkspaceMembership | null {
    return (
      this.memberships.find(
        (membership) =>
          membership.userId === userId &&
          membership.workspaceId === workspaceId,
      ) ?? null
    );
  }

  private membershipsForUser(userId: string): WorkspaceMembership[] {
    return this.memberships.filter(
      (membership) => membership.userId === userId,
    );
  }

  private primaryActiveMembership(userId: string): WorkspaceMembership | null {
    const active = this.membershipsForUser(userId)
      .filter((membership) => membership.status === 'ACTIVE')
      .sort((a, b) =>
        a.createdAt === b.createdAt
          ? a.id.localeCompare(b.id)
          : a.createdAt.localeCompare(b.createdAt),
      );
    return active[0] ?? null;
  }

  private activeOwnerCount(workspaceId: WorkspaceId): number {
    return this.memberships.filter(
      (membership) =>
        membership.workspaceId === workspaceId &&
        membership.role === 'OWNER' &&
        membership.status === 'ACTIVE',
    ).length;
  }

  private deriveActor(session: SessionRecord): ActorRef | null {
    const account = this.accountsById.get(session.userId);
    if (!account) return session.actor;
    if (account.platformAdmin) return this.globalAdminActor(account);
    const membership =
      (session.activeWorkspaceId
        ? this.findMembership(account.id, session.activeWorkspaceId)
        : null) ?? this.primaryActiveMembership(account.id);
    if (membership && membership.status === 'ACTIVE') {
      return {
        scope: 'WORKSPACE',
        userId: account.id,
        email: account.email,
        workspaceId: membership.workspaceId,
        workspaceRole: membership.role,
      };
    }
    return session.actor;
  }

  private applyLazySessionTransitions(
    session: SessionRecord,
    now: ISODate,
  ): void {
    if (
      session.status === 'MFA_PENDING' &&
      session.mfaChallengeExpiresAt !== null &&
      Date.parse(now) >= Date.parse(session.mfaChallengeExpiresAt)
    ) {
      session.status = 'EXPIRED';
      return;
    }
    if (session.status !== 'ACTIVE' && session.status !== 'LOCKED') return;
    if (
      evaluateAuthSessionAge({ authenticatedAt: session.authenticatedAt, now })
        .expired
    ) {
      session.status = 'EXPIRED';
      return;
    }
    if (session.status === 'ACTIVE') {
      const idle = evaluateAuthIdleLock({
        lastActivityAt: session.lastActivityAt,
        now,
      });
      if (idle.locked) {
        session.status = 'LOCKED';
        session.lockedAt = addAuthDurationMs(
          session.lastActivityAt,
          AUTH_SESSION_IDLE_LOCK_MS,
        );
      }
    }
  }

  private toSessionState(
    session: SessionRecord,
    now: ISODate,
  ): AuthSessionState {
    this.applyLazySessionTransitions(session, now);
    switch (session.status) {
      case 'UNAUTHENTICATED':
        return AuthSessionStateSchema.parse({ status: 'UNAUTHENTICATED' });
      case 'MFA_PENDING':
        return AuthSessionStateSchema.parse({
          status: 'MFA_PENDING',
          id: session.id,
          userId: session.userId,
          email: session.email,
          authenticatedAt: session.authenticatedAt,
          mfaChallengeExpiresAt:
            session.mfaChallengeExpiresAt ?? session.expiresAt,
        });
      case 'ACTIVE':
      case 'LOCKED': {
        const actor = this.deriveActor(session) ?? session.actor;
        if (!actor) {
          throw new Error('MockPhase00AuthRepo session actor is missing.');
        }
        const activeWorkspaceId =
          actor.scope === 'WORKSPACE'
            ? actor.workspaceId
            : session.activeWorkspaceId;
        const base = {
          id: session.id,
          actor,
          activeWorkspaceId,
          authenticatedAt: session.authenticatedAt,
          expiresAt: session.expiresAt,
          lastActivityAt: session.lastActivityAt,
        };
        return AuthSessionStateSchema.parse(
          session.status === 'ACTIVE'
            ? { status: 'ACTIVE', ...base }
            : {
                status: 'LOCKED',
                ...base,
                lockedAt: session.lockedAt ?? session.lastActivityAt,
              },
        );
      }
      case 'EXPIRED':
        return AuthSessionStateSchema.parse({
          status: 'EXPIRED',
          id: session.id,
          userId: session.userId,
          email: session.email,
          authenticatedAt: session.authenticatedAt,
          expiresAt: session.expiresAt,
        });
      case 'REVOKED':
        return AuthSessionStateSchema.parse({
          status: 'REVOKED',
          id: session.id,
          userId: session.userId,
          email: session.email,
          authenticatedAt: session.authenticatedAt,
          expiresAt: session.expiresAt,
        });
    }
  }

  private createSession(
    account: AccountRecord,
    kind: 'ACTIVE' | 'MFA_PENDING',
    now: ISODate,
  ): SessionRecord {
    this.sessionCounter += 1;
    const membership = account.platformAdmin
      ? null
      : this.primaryActiveMembership(account.id);
    const actor: ActorRef | null = account.platformAdmin
      ? this.globalAdminActor(account)
      : membership
        ? {
            scope: 'WORKSPACE',
            userId: account.id,
            email: account.email,
            workspaceId: membership.workspaceId,
            workspaceRole: membership.role,
          }
        : null;
    const expiresAt =
      kind === 'MFA_PENDING'
        ? addAuthDurationMs(now, MOCK_PHASE00_MFA_CHALLENGE_TTL_MS)
        : addAuthDurationMs(now, AUTH_SESSION_MAX_AGE_MS);
    const session: SessionRecord = {
      id: `phase00-session-${this.sessionCounter}`,
      userId: account.id,
      email: account.email,
      status: kind,
      actor,
      activeWorkspaceId: membership?.workspaceId ?? null,
      authenticatedAt: now,
      expiresAt,
      lastActivityAt: now,
      lockedAt: null,
      mfaChallengeExpiresAt: kind === 'MFA_PENDING' ? expiresAt : null,
      unlockFailedAttempts: 0,
      totpFailedAttempts: 0,
      signedOut: false,
    };
    this.sessions.set(session.id, session);
    return session;
  }

  private markSessionRevoked(session: SessionRecord): void {
    session.status = 'REVOKED';
    if (this.currentSessionId === session.id) {
      this.currentSessionId = null;
    }
  }

  private resolveCurrentActor(
    requestedActiveWorkspaceId?: WorkspaceId | null,
  ): ActorResolution {
    const session = this.currentSession();
    if (!session) {
      return { outcome: 'FAILED', error: { code: 'UNAUTHENTICATED' } };
    }
    const now = this.nowIso();
    const state = this.toSessionState(session, now);
    const account = this.accountsById.get(session.userId);
    if (!account) {
      return { outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } };
    }
    const resolution = resolveTrustedActor({
      session: state,
      accountStatus: account.status,
      memberships: this.membershipsForUser(account.id),
      requestedActiveWorkspaceId,
    });
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    return {
      outcome: 'RESOLVED',
      context: resolution.context,
      membership: resolution.membership,
      session,
    };
  }

  private transitionMembership(
    input: SuspendMembershipOperationInput | RevokeMembershipOperationInput,
    mode: 'SUSPEND' | 'REVOKE',
  ): AuthOperationResult<WorkspaceMembership> {
    const operationName =
      mode === 'SUSPEND' ? 'suspendMembership' : 'revokeMembership';
    const stored = this.storedResult<WorkspaceMembership>(
      operationName,
      input.idempotencyKey,
    );
    if (stored) return stored;
    if (!this.online) return failed('SERVICE_UNAVAILABLE');

    const membership = this.memberships.find(
      (entry) => entry.id === input.membershipId,
    );
    if (!membership) return failed('FORBIDDEN');

    const resolution = this.resolveCurrentActor(membership.workspaceId);
    if (resolution.outcome === 'FAILED') {
      return { outcome: 'FAILED', error: resolution.error };
    }
    const workspace = this.workspaces.get(membership.workspaceId);
    if (workspace?.onboardingStatus === 'PENDING') return failed('FORBIDDEN');

    const decision = authorizeAuthAction({
      actorContext: resolution.context,
      action:
        mode === 'SUSPEND'
          ? 'SUSPEND_WORKSPACE_MEMBER'
          : 'REVOKE_WORKSPACE_MEMBER',
      targetWorkspaceId: membership.workspaceId,
      targetMembership: membership,
      activeOwnerCount: this.activeOwnerCount(membership.workspaceId),
    });
    if (!decision.allowed) return failed(decision.code);

    const appliedStatus: MembershipStatus =
      mode === 'SUSPEND' ? 'SUSPENDED' : 'REVOKED';
    const expectation = evaluateStateExpectation({
      currentStatus: membership.status,
      currentUpdatedAt: membership.updatedAt,
      expectation: {
        idempotencyKey: input.idempotencyKey,
        expectedStatus: input.expectedStatus,
        expectedUpdatedAt: input.expectedUpdatedAt,
      },
      appliedStatus,
    });
    if (expectation.outcome === 'CONFLICT') return failed('CONFLICT');
    if (expectation.outcome === 'ALREADY_APPLIED') {
      const result = succeeded(WorkspaceMembershipSchema.parse(membership));
      this.storeResult(operationName, input.idempotencyKey, result);
      return result;
    }

    const now = this.nowIso();
    membership.status = appliedStatus;
    membership.updatedAt = now;
    for (const session of this.sessions.values()) {
      if (
        session.userId === membership.userId &&
        session.activeWorkspaceId === membership.workspaceId &&
        (session.status === 'ACTIVE' || session.status === 'LOCKED')
      ) {
        this.markSessionRevoked(session);
      }
    }
    this.recordAudit({
      operation:
        mode === 'SUSPEND' ? 'MEMBERSHIP_SUSPENDED' : 'MEMBERSHIP_REVOKED',
      actor: resolution.context.actor,
      workspaceId: membership.workspaceId,
      targetType: 'MEMBERSHIP',
      targetId: membership.id,
    });
    const result = succeeded(WorkspaceMembershipSchema.parse(membership));
    this.storeResult(operationName, input.idempotencyKey, result);
    return result;
  }

  private canManageInvitation(
    actor: ActorRef,
    invitation: InvitationRecord,
  ): boolean {
    if (actor.scope === 'GLOBAL') return true;
    return (
      actor.workspaceRole === 'OWNER' &&
      actor.workspaceId === invitation.workspaceId &&
      invitation.invitedByUserId === actor.userId
    );
  }

  private registerInvitation(invitation: InvitationRecord): void {
    this.invitations.set(invitation.id, invitation);
    this.invitationByToken.set(invitation.token, invitation);
  }

  private createInvitation(
    fields: {
      readonly email: AuthInvitation['email'];
      readonly workspaceId: WorkspaceId;
      readonly purpose: AuthInvitation['purpose'];
      readonly invitedRole: WorkspaceRole;
      readonly invitedByUserId: string;
    },
    now: ISODate,
  ): InvitationRecord {
    this.invitationCounter += 1;
    const invitation: InvitationRecord = {
      id: `phase00-invitation-${this.invitationCounter}`,
      email: fields.email,
      workspaceId: fields.workspaceId,
      purpose: fields.purpose,
      invitedRole: fields.invitedRole,
      invitedByUserId: fields.invitedByUserId,
      status: 'PENDING',
      issuedAt: now,
      expiresAt: addAuthDurationMs(now, AUTH_INVITATION_TTL_MS),
      consumedAt: null,
      revokedAt: null,
      updatedAt: now,
      token: `phase00-invitation-token-${this.invitationCounter}`,
    };
    this.registerInvitation(invitation);
    return invitation;
  }

  private toPublicInvitation(invitation: InvitationRecord): AuthInvitation {
    const { token: _token, ...publicFields } = invitation;
    void _token;
    return AuthInvitationSchema.parse(publicFields);
  }

  private lazyExpireInvitation(
    invitation: InvitationRecord,
    now: ISODate,
  ): void {
    if (invitation.status !== 'PENDING') return;
    const evaluation = evaluateAuthInvitationExpiry({
      issuedAt: invitation.issuedAt,
      expiresAt: invitation.expiresAt,
      now,
    });
    if (!evaluation.expired) return;
    invitation.status = 'EXPIRED';
    invitation.updatedAt = now;
    this.recordAudit({
      operation: 'INVITATION_EXPIRED',
      actor: null,
      workspaceId: invitation.workspaceId,
      targetType: 'INVITATION',
      targetId: invitation.id,
    });
  }

  private recordAudit(params: {
    readonly operation: AuthAuditOperation;
    readonly actor: ActorRef | null;
    readonly workspaceId: WorkspaceId | null;
    readonly targetType: AuthAuditEvent['targetType'];
    readonly targetId: string;
    readonly metadata?: Record<string, unknown> | null;
  }): void {
    if (!isAuthAuditRequired(params.operation)) return;
    const metadata = redactAuthAuditMetadata(params.metadata ?? null);
    const input = RecordAuthAuditInputSchema.parse({
      actor: params.actor,
      workspaceId: params.workspaceId,
      operation: params.operation,
      targetType: params.targetType,
      targetId: params.targetId,
      metadata,
    });
    this.auditCounter += 1;
    const event = AuthAuditEventSchema.parse({
      ...input,
      id: `phase00-audit-${this.auditCounter}`,
      serverTimestamp: this.nowIso(),
    });
    this.auditEvents.push(event);
  }

  private storedResult<T>(
    operation: string,
    idempotencyKey: string,
  ): AuthOperationResult<T> | null {
    const stored = this.idempotentResults.get(`${operation}:${idempotencyKey}`);
    if (!stored) return null;
    return cloneValue(stored) as AuthOperationResult<T>;
  }

  private storeResult<T>(
    operation: string,
    idempotencyKey: string,
    result: AuthOperationResult<T>,
  ): void {
    if (result.outcome !== 'SUCCEEDED') return;
    this.idempotentResults.set(
      `${operation}:${idempotencyKey}`,
      cloneValue(result) as AuthOperationResult<unknown>,
    );
  }

  private async verifyAccountPassword(
    account: AccountRecord,
    password: string,
  ): Promise<boolean> {
    if (account.passwordSalt === null || account.passwordHash === null) {
      return false;
    }
    return verifySecretPbkdf2(
      password,
      account.passwordSalt,
      account.passwordHash,
      account.passwordIterations,
    );
  }

  private async hashNewPassword(
    password: string,
  ): Promise<{ readonly salt: string; readonly hash: string }> {
    const salt = generateSaltHex();
    const hash = await hashSecretPbkdf2(password, salt, PBKDF2_ITERATIONS);
    return { salt, hash };
  }

  private signInCooldownRetryAfter(email: string, now: ISODate): number | null {
    const cooldownUntil = this.signInCooldowns.get(email);
    if (!cooldownUntil) return null;
    const remainingMs = Date.parse(cooldownUntil) - Date.parse(now);
    if (remainingMs > 0) return Math.ceil(remainingMs / 1000);
    this.signInCooldowns.delete(email);
    this.signInFailures.delete(email);
    return null;
  }

  private applySignInCooldown(email: string, now: ISODate): number {
    const episodes = (this.signInLockoutEpisodes.get(email) ?? 0) + 1;
    this.signInLockoutEpisodes.set(email, episodes);
    const retryAfterSeconds = Math.min(
      SIGN_IN_COOLDOWN_BASE_SECONDS * 2 ** (episodes - 1),
      SIGN_IN_COOLDOWN_MAX_SECONDS,
    );
    this.signInCooldowns.set(
      email,
      addAuthDurationMs(now, retryAfterSeconds * 1000),
    );
    return retryAfterSeconds;
  }

  private recordSignInFailure(
    email: string,
    now: ISODate,
  ): { readonly rateLimited: boolean; readonly retryAfterSeconds?: number } {
    let record = this.signInFailures.get(email);
    if (
      !record ||
      Date.parse(now) - Date.parse(record.windowStart) >
        SIGN_IN_FAILURE_WINDOW_MS
    ) {
      record = { failedAttempts: 0, windowStart: now };
      this.signInFailures.set(email, record);
    }
    record.failedAttempts += 1;
    if (record.failedAttempts >= SIGN_IN_MAX_FAILED_ATTEMPTS) {
      const retryAfterSeconds = this.applySignInCooldown(email, now);
      record.failedAttempts = 0;
      record.windowStart = now;
      return { rateLimited: true, retryAfterSeconds };
    }
    return { rateLimited: false };
  }

  private recordPasswordResetRequest(email: string, now: ISODate): boolean {
    const nowMs = Date.parse(now);
    const recent = (this.passwordResetRequests.get(email) ?? []).filter(
      (timestamp) => nowMs - timestamp < PASSWORD_RESET_WINDOW_MS,
    );
    if (recent.length >= PASSWORD_RESET_MAX_PER_WINDOW) {
      this.passwordResetRequests.set(email, recent);
      return false;
    }
    recent.push(nowMs);
    this.passwordResetRequests.set(email, recent);
    return true;
  }

  private invitationReissueRetryAfter(
    email: string,
    now: ISODate,
  ): number | null {
    const nowMs = Date.parse(now);
    const recent = (this.invitationReissueRequests.get(email) ?? []).filter(
      (timestamp) => nowMs - timestamp < INVITATION_REISSUE_WINDOW_MS,
    );
    this.invitationReissueRequests.set(email, recent);
    if (recent.length < INVITATION_REISSUE_MAX_PER_WINDOW) return null;
    const oldest = Math.min(...recent);
    return Math.ceil((oldest + INVITATION_REISSUE_WINDOW_MS - nowMs) / 1000);
  }

  private recordReissueRequest(email: string, now: ISODate): void {
    const recent = this.invitationReissueRequests.get(email) ?? [];
    recent.push(Date.parse(now));
    this.invitationReissueRequests.set(email, recent);
  }

  private paginate<T>(
    items: readonly T[],
    cursor: AuthQueryCursor | undefined,
    limit: AuthQueryLimit,
  ): {
    readonly items: T[];
    readonly nextCursor: AuthQueryCursor | null;
    readonly limit: AuthQueryLimit;
  } {
    let offset = 0;
    if (cursor !== undefined) {
      const match = new RegExp(`^${CURSOR_PREFIX}(\\d+)$`).exec(cursor);
      if (!match) {
        throw new RepoError('VALIDATION', 'Invalid auth query cursor.');
      }
      offset = Number(match[1]);
    }
    const pageItems = items.slice(offset, offset + limit);
    const nextOffset = offset + pageItems.length;
    return {
      items: cloneValue(pageItems),
      nextCursor:
        nextOffset < items.length ? `${CURSOR_PREFIX}${nextOffset}` : null,
      limit,
    };
  }
}
