import { createHash } from 'node:crypto';

import {
  ACCOUNT_STATUSES,
  AUTH_SESSION_IDLE_LOCK_MS,
  AuthAuditEventSchema,
  AuthSessionStateSchema,
  RecordAuthAuditInputSchema,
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
  type AccountStatus,
  type ActorContext,
  type ActorRef,
  type AuthAuditEvent,
  type AuthAuditOperation,
  type AuthAuditTargetType,
  type AuthOperationErrorCode,
  type AuthOperationResult,
  type AuthSessionState,
  type AuthSessionStatus,
  type ISODate,
  type MembershipStatus,
  type TotpEnrollmentStatus,
  type WorkspaceId,
  type WorkspaceMembership,
  type WorkspaceRole,
} from '@console/domain';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  getFirestore,
  type DocumentData,
  type DocumentReference,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { z } from 'zod';

/**
 * Trusted-boundary primitives for the Phase 00 Cloud Functions adapter
 * (FIREBASE-ARCHITECTURE.md §2/§3.2/§5, Admin SDK authorization rule D9).
 *
 * Every user-facing handler must authenticate through here: the caller
 * ID token is verified with `checkRevoked = true`, the actor is
 * resolved from live Firestore `accounts/{uid}` and membership
 * documents (never from custom claims alone), platform ADMINs must
 * additionally present a TOTP second factor with an ENROLLED account,
 * and only then do domain `authorizeAuthAction` /
 * `authorizeAuthTenantQuery` decisions run. State-changing operations
 * record idempotency keys in `authIdempotency`, recheck expected
 * status/`updatedAt` inside Firestore transactions, enforce
 * `authRateLimits` buckets, and write immutable redacted
 * `authAuditEvents` in the same transaction as the mutation.
 */

if (getApps().length === 0) {
  initializeApp();
}

export function db(): Firestore {
  return getFirestore(getApp());
}

export function auth() {
  return getAuth(getApp());
}

/** Domain-shaped failure carrying a bounded Phase 00 error code. */
export class DomainFailure extends Error {
  readonly retryAfterSeconds?: number;

  constructor(
    readonly code: AuthOperationErrorCode,
    retryAfterSeconds?: number,
  ) {
    super(code);
    this.name = 'DomainFailure';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function succeeded<T>(value: T): AuthOperationResult<T> {
  return { outcome: 'SUCCEEDED', value };
}

export function failed<T>(
  code: AuthOperationErrorCode,
  retryAfterSeconds?: number,
): AuthOperationResult<T> {
  return {
    outcome: 'FAILED',
    error:
      retryAfterSeconds === undefined ? { code } : { code, retryAfterSeconds },
  };
}

export function nowIso(): ISODate {
  return new Date().toISOString();
}

export function addMs(timestamp: ISODate, milliseconds: number): ISODate {
  return addAuthDurationMs(timestamp, milliseconds);
}

/** Validates callable input; malformed input is an invalid-argument error. */
export function parseCallableInput<S extends z.ZodType>(
  schema: S,
  data: unknown,
): z.output<S> {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    throw new HttpsError(
      'invalid-argument',
      `Invalid input: ${result.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ')}`,
    );
  }
  return result.data;
}

// ---------------------------------------------------------------------------
// Authentication and trusted actor resolution
// ---------------------------------------------------------------------------

export interface AuthenticatedCaller {
  readonly uid: string;
  readonly email: string | null;
  readonly token: DecodedIdToken;
  /** Token `auth_time` in milliseconds (last full authentication). */
  readonly authTimeMs: number;
}

/**
 * Authenticates a callable request. When a raw bearer token is present
 * it is verified explicitly with `checkRevoked = true` (D9); otherwise
 * the framework-verified `request.auth` is used. Throws
 * `DomainFailure('UNAUTHENTICATED')` when no usable identity exists.
 */
export async function authenticate(
  request: CallableRequest,
): Promise<AuthenticatedCaller> {
  const header = request.rawRequest?.headers?.authorization;
  const bearer = Array.isArray(header) ? header[0] : header;
  if (bearer?.startsWith('Bearer ')) {
    let decoded: DecodedIdToken;
    try {
      decoded = await auth().verifyIdToken(
        bearer.slice('Bearer '.length),
        true,
      );
    } catch (error) {
      // Sanitized diagnostic (no token material): distinguishes project/
      // audience/revocation verification failures in deployed logs.
      const code =
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof error.code === 'string'
          ? error.code
          : 'unknown';
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`verifyIdToken failed code=${code} message=${message}`);
      throw new DomainFailure('UNAUTHENTICATED');
    }
    return toCaller(decoded);
  }
  if (request.auth?.uid) {
    // Framework AuthData carries claims under `.token`; synthesized
    // emulator callers pass a DecodedIdToken-shaped object directly.
    const claims = request.auth.token;
    const decoded =
      typeof claims === 'object' && claims !== null && !Array.isArray(claims)
        ? { ...claims, uid: request.auth.uid }
        : request.auth;
    return toCaller(decoded as unknown as DecodedIdToken);
  }
  throw new DomainFailure('UNAUTHENTICATED');
}

function toCaller(token: DecodedIdToken): AuthenticatedCaller {
  const authTime =
    typeof token.auth_time === 'number' ? token.auth_time * 1000 : 0;
  return {
    uid: token.uid,
    email: typeof token.email === 'string' ? token.email : null,
    token,
    authTimeMs: authTime,
  };
}

export function hasTotpSecondFactor(caller: AuthenticatedCaller): boolean {
  return caller.token.firebase?.sign_in_second_factor === 'totp';
}

// ---------------------------------------------------------------------------
// Firestore document mapping (tolerant of minimally seeded documents)
// ---------------------------------------------------------------------------

export interface AccountDoc {
  readonly email: string;
  readonly status: AccountStatus;
  readonly platformAdmin: boolean;
  readonly totpStatus: TotpEnrollmentStatus;
  readonly totpEnrolledAt: ISODate | null;
  readonly passwordSetAt: ISODate | null;
  readonly passwordChangedAt: ISODate | null;
  readonly authVersion: number;
  readonly createdAt: ISODate;
  readonly updatedAt: ISODate;
}

const EPOCH = '1970-01-01T00:00:00.000Z';

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asIsoDate(value: unknown): ISODate | null {
  const text = asString(value);
  return text !== null && !Number.isNaN(Date.parse(text)) ? text : null;
}

function asAccountStatus(value: unknown): AccountStatus {
  return typeof value === 'string' &&
    (ACCOUNT_STATUSES as readonly string[]).includes(value)
    ? (value as AccountStatus)
    : 'PENDING_ACTIVATION';
}

export function toAccountDoc(data: DocumentData | undefined): AccountDoc {
  const updatedAt = asIsoDate(data?.updatedAt) ?? EPOCH;
  return {
    email: asString(data?.email) ?? '',
    status: asAccountStatus(data?.status),
    platformAdmin: data?.platformAdmin === true,
    totpStatus: data?.totpStatus === 'ENROLLED' ? 'ENROLLED' : 'NOT_ENROLLED',
    totpEnrolledAt: asIsoDate(data?.totpEnrolledAt),
    passwordSetAt: asIsoDate(data?.passwordSetAt),
    passwordChangedAt: asIsoDate(data?.passwordChangedAt),
    authVersion: typeof data?.authVersion === 'number' ? data.authVersion : 0,
    createdAt: asIsoDate(data?.createdAt) ?? updatedAt,
    updatedAt,
  };
}

export async function loadAccount(uid: string): Promise<AccountDoc | null> {
  const snapshot = await db().collection('accounts').doc(uid).get();
  return snapshot.exists ? toAccountDoc(snapshot.data()) : null;
}

export async function loadAccountByEmail(
  email: string,
): Promise<{ readonly uid: string; readonly account: AccountDoc } | null> {
  const query = await db()
    .collection('accounts')
    .where('email', '==', email)
    .limit(1)
    .get();
  const doc = query.docs[0];
  return doc ? { uid: doc.id, account: toAccountDoc(doc.data()) } : null;
}

export function toMembership(
  docId: string,
  workspaceId: WorkspaceId,
  data: DocumentData | undefined,
): WorkspaceMembership {
  const updatedAt = asIsoDate(data?.updatedAt) ?? EPOCH;
  return WorkspaceMembershipSchema.parse({
    id: asString(data?.id) ?? docId,
    userId: asString(data?.userId) ?? docId,
    workspaceId: asString(data?.workspaceId) ?? workspaceId,
    role: data?.role === 'OWNER' ? 'OWNER' : 'CASHIER',
    status: (['PENDING', 'ACTIVE', 'SUSPENDED', 'REVOKED'] as const).includes(
      data?.status as MembershipStatus,
    )
      ? (data?.status as MembershipStatus)
      : 'PENDING',
    joinedAt: asIsoDate(data?.joinedAt) ?? asIsoDate(data?.createdAt),
    createdAt: asIsoDate(data?.createdAt) ?? updatedAt,
    updatedAt,
  });
}

export async function loadMembershipsForUser(
  uid: string,
): Promise<WorkspaceMembership[]> {
  // Membership documents are keyed by uid under each workspace, so
  // match on the document path as well as the `userId` field (seeded
  // documents may omit the redundant field).
  const query = await db().collectionGroup('members').get();
  return query.docs
    .filter((doc) => doc.id === uid || doc.data().userId === uid)
    .map((doc) => {
      const parentId = doc.ref.parent.parent?.id ?? '';
      return toMembership(doc.id, parentId, doc.data());
    });
}

export interface ResolvedActor {
  readonly caller: AuthenticatedCaller;
  readonly account: AccountDoc;
  readonly context: ActorContext;
  readonly membership: WorkspaceMembership | null;
}

function sortMemberships(
  memberships: readonly WorkspaceMembership[],
): WorkspaceMembership[] {
  return [...memberships].sort((a, b) =>
    a.createdAt === b.createdAt
      ? a.id.localeCompare(b.id)
      : a.createdAt.localeCompare(b.createdAt),
  );
}

/**
 * Resolves the trusted actor for a protected operation from live
 * Firestore state and runs the domain `resolveTrustedActor` rules on a
 * synthesized ACTIVE session snapshot. Platform ADMINs additionally
 * require a TOTP second factor and an ENROLLED account.
 */
export async function resolveActor(
  caller: AuthenticatedCaller,
  requestedActiveWorkspaceId?: WorkspaceId | null,
): Promise<ResolvedActor> {
  const account = await loadAccount(caller.uid);
  if (!account) throw new DomainFailure('UNAUTHENTICATED');

  let preliminary: ActorRef;
  let memberships: WorkspaceMembership[] = [];
  if (account.platformAdmin) {
    if (!hasTotpSecondFactor(caller) || account.totpStatus !== 'ENROLLED') {
      throw new DomainFailure('FORBIDDEN');
    }
    preliminary = {
      scope: 'GLOBAL',
      userId: caller.uid,
      email: caller.email ?? account.email,
      platformRole: 'ADMIN',
    };
    memberships = await loadMembershipsForUser(caller.uid);
  } else {
    memberships = sortMemberships(await loadMembershipsForUser(caller.uid));
    const requested = requestedActiveWorkspaceId
      ? memberships.find(
          (entry) => entry.workspaceId === requestedActiveWorkspaceId,
        )
      : undefined;
    const chosen =
      requested ??
      memberships.find((entry) => entry.status === 'ACTIVE') ??
      memberships[0];
    if (!chosen) throw new DomainFailure('SESSION_REVOKED');
    preliminary = {
      scope: 'WORKSPACE',
      userId: caller.uid,
      email: caller.email ?? account.email,
      workspaceId: chosen.workspaceId,
      workspaceRole: chosen.role,
    };
  }

  const now = nowIso();
  const sessionState = AuthSessionStateSchema.parse({
    status: 'ACTIVE',
    id: 'trusted-boundary',
    actor: preliminary,
    activeWorkspaceId:
      preliminary.scope === 'WORKSPACE'
        ? preliminary.workspaceId
        : (requestedActiveWorkspaceId ?? null),
    authenticatedAt: now,
    expiresAt: addMs(now, 60 * 60 * 1000),
    lastActivityAt: now,
  });
  const resolution = resolveTrustedActor({
    session: sessionState,
    accountStatus: account.status,
    memberships,
    requestedActiveWorkspaceId,
  });
  if (resolution.outcome === 'FAILED') {
    throw new DomainFailure(resolution.error.code);
  }
  return {
    caller,
    account,
    context: resolution.context,
    membership: resolution.membership,
  };
}

export function globalAdminActor(uid: string, email: string): ActorRef {
  return { scope: 'GLOBAL', userId: uid, email, platformRole: 'ADMIN' };
}

export function workspaceActor(
  membership: WorkspaceMembership,
  email: string,
): ActorRef {
  return {
    scope: 'WORKSPACE',
    userId: membership.userId,
    email,
    workspaceId: membership.workspaceId,
    workspaceRole: membership.role,
  };
}

// ---------------------------------------------------------------------------
// Domain authorization wrappers
// ---------------------------------------------------------------------------

export function authorize(
  context: ActorContext,
  action: Parameters<typeof authorizeAuthAction>[0]['action'],
  params: Partial<Parameters<typeof authorizeAuthAction>[0]> = {},
): ReturnType<typeof authorizeAuthAction> {
  const decision = authorizeAuthAction({
    actorContext: context,
    action,
    ...params,
  });
  if (!decision.allowed) throw new DomainFailure(decision.code);
  return decision;
}

export function authorizeTenantQuery(
  context: ActorContext,
  workspaceId: WorkspaceId | null,
): void {
  const decision = authorizeAuthTenantQuery(context, workspaceId);
  if (!decision.allowed) throw new DomainFailure(decision.code);
}

/** Commit-time expectation check; throws `CONFLICT`, returns ALREADY_APPLIED when applicable. */
export function checkExpectation<TStatus extends string>(params: {
  readonly currentStatus: TStatus;
  readonly currentUpdatedAt?: ISODate | null;
  readonly expectedStatus: TStatus;
  readonly expectedUpdatedAt?: ISODate;
  readonly appliedStatus: TStatus;
  readonly idempotencyKey: string;
}): 'PROCEED' | 'ALREADY_APPLIED' {
  const decision = evaluateStateExpectation({
    currentStatus: params.currentStatus,
    currentUpdatedAt: params.currentUpdatedAt ?? null,
    expectation: {
      idempotencyKey: params.idempotencyKey,
      expectedStatus: params.expectedStatus,
      expectedUpdatedAt: params.expectedUpdatedAt,
    },
    appliedStatus: params.appliedStatus,
  });
  if (decision.outcome === 'CONFLICT') throw new DomainFailure('CONFLICT');
  return decision.outcome === 'ALREADY_APPLIED' ? 'ALREADY_APPLIED' : 'PROCEED';
}

// ---------------------------------------------------------------------------
// Audit (immutable, redacted, inside the caller's transaction)
// ---------------------------------------------------------------------------

export function auditInTx(
  tx: Transaction,
  params: {
    readonly operation: AuthAuditOperation;
    readonly actor: ActorRef | null;
    readonly workspaceId: WorkspaceId | null;
    readonly targetType: AuthAuditTargetType;
    readonly targetId: string;
    readonly metadata?: Record<string, unknown> | null;
    readonly serverTimestamp?: ISODate;
  },
): DocumentReference {
  if (!isAuthAuditRequired(params.operation)) {
    throw new Error(`Audit operation ${params.operation} is not required.`);
  }
  const ref = db().collection('authAuditEvents').doc();
  const input = RecordAuthAuditInputSchema.parse({
    actor: params.actor,
    workspaceId: params.workspaceId,
    operation: params.operation,
    targetType: params.targetType,
    targetId: params.targetId,
    metadata: redactAuthAuditMetadata(params.metadata ?? null),
  });
  const event: AuthAuditEvent = AuthAuditEventSchema.parse({
    ...input,
    id: ref.id,
    serverTimestamp: params.serverTimestamp ?? nowIso(),
  });
  tx.set(ref, { ...event });
  return ref;
}

export async function recordAudit(params: {
  readonly operation: AuthAuditOperation;
  readonly actor: ActorRef | null;
  readonly workspaceId: WorkspaceId | null;
  readonly targetType: AuthAuditTargetType;
  readonly targetId: string;
  readonly metadata?: Record<string, unknown> | null;
  readonly serverTimestamp?: ISODate;
}): Promise<void> {
  await db().runTransaction(async (tx) => {
    auditInTx(tx, params);
  });
}

// ---------------------------------------------------------------------------
// Idempotency (stored successful results, replayed verbatim)
// ---------------------------------------------------------------------------

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function bucketKey(...parts: string[]): string {
  return sha256Hex(parts.join(':'));
}

/**
 * Runs `work` inside a transaction recorded under `authIdempotency`:
 * a replayed key returns the stored successful result without
 * re-applying the mutation; domain failures are not stored.
 */
export async function runIdempotent<T>(
  operation: string,
  idempotencyKey: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<AuthOperationResult<T>> {
  const ref = db()
    .collection('authIdempotency')
    .doc(bucketKey(operation, idempotencyKey));
  try {
    return await db().runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (snapshot.exists) {
        return snapshot.data()?.result as AuthOperationResult<T>;
      }
      const value = await work(tx);
      const result: AuthOperationResult<T> = { outcome: 'SUCCEEDED', value };
      tx.set(ref, {
        operation,
        key: idempotencyKey,
        result,
        createdAt: nowIso(),
      });
      return result;
    });
  } catch (error) {
    if (error instanceof DomainFailure) {
      return failed(error.code, error.retryAfterSeconds);
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Rate limiting (`authRateLimits`, server-only)
// ---------------------------------------------------------------------------

/** Retry-after seconds while a bucket is in cooldown, else null. */
export async function rateLimitRetryAfter(
  bucket: string,
): Promise<number | null> {
  const snapshot = await db().collection('authRateLimits').doc(bucket).get();
  if (!snapshot.exists) return null;
  const cooldownUntil = snapshot.data()?.cooldownUntil;
  if (typeof cooldownUntil !== 'string') return null;
  const remainingMs = Date.parse(cooldownUntil) - Date.parse(nowIso());
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : null;
}

/**
 * Records one failure in a bucket; when the consecutive count reaches
 * `maxAttempts` within `windowMs`, a cooldown (exponential per episode,
 * capped at 15 minutes) starts and its retry-after is returned.
 */
export async function recordRateLimitFailure(
  bucket: string,
  opts: {
    readonly maxAttempts: number;
    readonly windowMs: number;
    readonly cooldownBaseSeconds: number;
  },
): Promise<number | null> {
  const ref = db().collection('authRateLimits').doc(bucket);
  const now = nowIso();
  return db().runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const data = snapshot.exists ? snapshot.data() : undefined;
    const windowStart =
      typeof data?.windowStart === 'string' ? data.windowStart : now;
    const episodes = typeof data?.episodes === 'number' ? data.episodes : 0;
    let attempts = typeof data?.attempts === 'number' ? data.attempts : 0;
    attempts =
      Date.parse(now) - Date.parse(windowStart) > opts.windowMs ? 0 : attempts;
    attempts += 1;

    let cooldownUntil: string | null = null;
    let nextEpisodes = episodes;
    let retryAfter: number | null = null;
    if (attempts >= opts.maxAttempts) {
      nextEpisodes = episodes + 1;
      retryAfter = Math.min(
        opts.cooldownBaseSeconds * 2 ** (nextEpisodes - 1),
        15 * 60,
      );
      cooldownUntil = addMs(now, retryAfter * 1000);
      attempts = 0;
    }
    tx.set(ref, {
      attempts,
      windowStart: cooldownUntil ?? windowStart,
      cooldownUntil,
      episodes: nextEpisodes,
      updatedAt: now,
    });
    return retryAfter;
  });
}

export async function clearRateLimit(bucket: string): Promise<void> {
  await db().collection('authRateLimits').doc(bucket).delete();
}

/** Fixed-window attempt counter; false once `maxAttempts` is reached in the window. */
export async function recordWindowedAttempt(
  bucket: string,
  maxAttempts: number,
  windowMs: number,
): Promise<boolean> {
  const ref = db().collection('authRateLimits').doc(bucket);
  const now = nowIso();
  return db().runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const data = snapshot.exists ? snapshot.data() : undefined;
    const windowStart =
      typeof data?.windowStart === 'string' ? data.windowStart : now;
    let attempts = typeof data?.attempts === 'number' ? data.attempts : 0;
    attempts =
      Date.parse(now) - Date.parse(windowStart) > windowMs ? 0 : attempts;
    if (attempts >= maxAttempts) {
      tx.set(ref, {
        attempts,
        windowStart,
        cooldownUntil: null,
        episodes: 0,
        updatedAt: now,
      });
      return false;
    }
    tx.set(ref, {
      attempts: attempts + 1,
      windowStart,
      cooldownUntil: null,
      episodes: 0,
      updatedAt: now,
    });
    return true;
  });
}

// ---------------------------------------------------------------------------
// Session document mapping (lazy expiry/idle via auth-clock evaluators)
// ---------------------------------------------------------------------------

export interface SessionDoc {
  readonly id: string;
  readonly uid: string;
  readonly email: string;
  readonly state: AuthSessionStatus;
  readonly actor: ActorRef | null;
  readonly activeWorkspaceId: WorkspaceId | null;
  readonly authenticatedAt: ISODate;
  readonly expiresAt: ISODate;
  readonly lastActivityAt: ISODate;
  readonly lockedAt: ISODate | null;
  readonly mfaChallengeExpiresAt: ISODate | null;
  readonly failedUnlockAttempts: number;
  readonly totpFailedAttempts: number;
  readonly signedOut: boolean;
  readonly revokedAt: ISODate | null;
  readonly createdAt: ISODate;
  readonly updatedAt: ISODate;
}

const SESSION_STATES: readonly string[] = [
  'UNAUTHENTICATED',
  'MFA_PENDING',
  'ACTIVE',
  'LOCKED',
  'EXPIRED',
  'REVOKED',
];

export function toSessionDoc(
  docId: string,
  data: DocumentData | undefined,
): SessionDoc {
  const updatedAt = asIsoDate(data?.updatedAt) ?? EPOCH;
  const authenticatedAt = asIsoDate(data?.authenticatedAt) ?? updatedAt;
  const rawState = data?.state ?? data?.status;
  return {
    id: asString(data?.id) ?? docId,
    uid: asString(data?.uid) ?? asString(data?.userId) ?? '',
    email: asString(data?.email) ?? '',
    state:
      typeof rawState === 'string' && SESSION_STATES.includes(rawState)
        ? (rawState as AuthSessionStatus)
        : 'REVOKED',
    actor: (data?.actor as ActorRef | undefined) ?? null,
    activeWorkspaceId: asString(data?.activeWorkspaceId) as WorkspaceId | null,
    authenticatedAt,
    expiresAt: asIsoDate(data?.expiresAt) ?? authenticatedAt,
    lastActivityAt: asIsoDate(data?.lastActivityAt) ?? authenticatedAt,
    lockedAt: asIsoDate(data?.lockedAt),
    mfaChallengeExpiresAt: asIsoDate(data?.mfaChallengeExpiresAt),
    failedUnlockAttempts:
      typeof data?.failedUnlockAttempts === 'number'
        ? data.failedUnlockAttempts
        : 0,
    totpFailedAttempts:
      typeof data?.totpFailedAttempts === 'number'
        ? data.totpFailedAttempts
        : 0,
    signedOut: data?.signedOut === true,
    revokedAt: asIsoDate(data?.revokedAt),
    createdAt: asIsoDate(data?.createdAt) ?? updatedAt,
    updatedAt,
  };
}

export async function loadSession(
  sessionId: string,
): Promise<SessionDoc | null> {
  const snapshot = await db().collection('authSessions').doc(sessionId).get();
  return snapshot.exists ? toSessionDoc(snapshot.id, snapshot.data()) : null;
}

/** Effective session status after lazy 12h-expiry / 15m-idle / MFA-expiry transitions. */
export function effectiveSessionState(
  session: SessionDoc,
  now: ISODate,
): AuthSessionStatus {
  if (
    session.state === 'MFA_PENDING' &&
    session.mfaChallengeExpiresAt !== null &&
    Date.parse(now) >= Date.parse(session.mfaChallengeExpiresAt)
  ) {
    return 'EXPIRED';
  }
  if (session.state !== 'ACTIVE' && session.state !== 'LOCKED') {
    return session.state;
  }
  if (
    evaluateAuthSessionAge({ authenticatedAt: session.authenticatedAt, now })
      .expired
  ) {
    return 'EXPIRED';
  }
  if (
    session.state === 'ACTIVE' &&
    evaluateAuthIdleLock({ lastActivityAt: session.lastActivityAt, now }).locked
  ) {
    return 'LOCKED';
  }
  return session.state;
}

export function isInvitationExpired(
  invitation: { readonly issuedAt: ISODate; readonly expiresAt: ISODate },
  now: ISODate,
): boolean {
  return evaluateAuthInvitationExpiry({
    issuedAt: invitation.issuedAt,
    expiresAt: invitation.expiresAt,
    now,
  }).expired;
}

export function sessionToDomainState(
  session: SessionDoc,
  actor: ActorRef | null,
  now: ISODate,
): AuthSessionState {
  const status = effectiveSessionState(session, now);
  switch (status) {
    case 'UNAUTHENTICATED':
      return AuthSessionStateSchema.parse({ status: 'UNAUTHENTICATED' });
    case 'MFA_PENDING':
      return AuthSessionStateSchema.parse({
        status: 'MFA_PENDING',
        id: session.id,
        userId: session.uid,
        email: session.email,
        authenticatedAt: session.authenticatedAt,
        mfaChallengeExpiresAt:
          session.mfaChallengeExpiresAt ?? session.expiresAt,
      });
    case 'ACTIVE':
    case 'LOCKED': {
      if (!actor) throw new DomainFailure('SESSION_REVOKED');
      const base = {
        id: session.id,
        actor,
        activeWorkspaceId:
          actor.scope === 'WORKSPACE'
            ? actor.workspaceId
            : session.activeWorkspaceId,
        authenticatedAt: session.authenticatedAt,
        expiresAt: session.expiresAt,
        lastActivityAt: session.lastActivityAt,
      };
      return AuthSessionStateSchema.parse(
        status === 'ACTIVE'
          ? { status: 'ACTIVE', ...base }
          : {
              status: 'LOCKED',
              ...base,
              lockedAt:
                session.lockedAt ??
                addMs(session.lastActivityAt, AUTH_SESSION_IDLE_LOCK_MS),
            },
      );
    }
    case 'EXPIRED':
      return AuthSessionStateSchema.parse({
        status: 'EXPIRED',
        id: session.id,
        userId: session.uid,
        email: session.email,
        authenticatedAt: session.authenticatedAt,
        expiresAt: session.expiresAt,
      });
    case 'REVOKED':
      return AuthSessionStateSchema.parse({
        status: 'REVOKED',
        id: session.id,
        userId: session.uid,
        email: session.email,
        authenticatedAt: session.authenticatedAt,
        expiresAt: session.expiresAt,
      });
  }
}

export function membershipRole(
  membership: WorkspaceMembership | null,
): WorkspaceRole | null {
  return membership?.role ?? null;
}

export function asWorkspaceId(value: unknown): WorkspaceId | null {
  return typeof value === 'string' && value.length > 0
    ? (value as WorkspaceId)
    : null;
}

export function asMembershipStatus(
  value: unknown,
): MembershipStatus | undefined {
  return value === 'PENDING' ||
    value === 'ACTIVE' ||
    value === 'SUSPENDED' ||
    value === 'REVOKED'
    ? value
    : undefined;
}
