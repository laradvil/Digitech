import { randomBytes, randomUUID, createHash } from 'node:crypto';

import {
  AUTH_INVITATION_TTL_MS,
  AUTH_SESSION_MAX_AGE_MS,
  AcceptedOperationSchema,
  AuthInvitationQuerySchema,
  AuthInvitationSchema,
  BootstrapFirstAdminOperationInputSchema,
  ConsumeInvitationOperationInputSchema,
  InitiateAdminPasswordResetOperationInputSchema,
  IssueInvitationOperationInputSchema,
  LockSessionOperationInputSchema,
  PasswordCredentialMetadataSchema,
  PasswordResetRequestInputSchema,
  ReadSessionOperationInputSchema,
  RefreshSessionOperationInputSchema,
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
  UpdateWorkspaceTransferPermissionOperationInputSchema,
  WorkspaceMembershipQuerySchema,
  WorkspaceMembershipSchema,
  WorkspaceIdSchema,
  AuthAuditQuerySchema,
  evaluateStateExpectation,
  type AcceptedOperation,
  type ActorRef,
  type AuthAuditEvent,
  type AuthErrorCode,
  type AuthInvitation,
  type AuthOperationResult,
  type AuthSessionState,
  type EmailPasswordSignInResult,
  type FirstAdminBootstrapState,
  type ISODate,
  type MembershipStatus,
  type PasswordCredentialMetadata,
  type PasswordUnlockResult,
  type TotpChallengeResult,
  type TotpCredentialMetadata,
  type UnauthenticatedSessionState,
  type WorkspaceId,
  type WorkspaceMembership,
} from '@console/domain';
import {
  type DocumentData,
  type DocumentReference,
} from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';

import {
  DomainFailure,
  addMs,
  auditInTx,
  authenticate,
  auth,
  authorize,
  authorizeTenantQuery,
  bucketKey,
  checkExpectation,
  clearRateLimit,
  db,
  effectiveSessionState,
  failed,
  globalAdminActor,
  hasTotpSecondFactor,
  isInvitationExpired,
  loadAccount,
  loadAccountByEmail,
  loadMembershipsForUser,
  loadSession,
  nowIso,
  parseCallableInput,
  rateLimitRetryAfter,
  recordAudit,
  recordRateLimitFailure,
  recordWindowedAttempt,
  resolveActor,
  runIdempotent,
  sessionToDomainState,
  succeeded,
  toMembership,
  workspaceActor,
  type AuthenticatedCaller,
  type ResolvedActor,
  type SessionDoc,
} from './trusted-boundary';

/**
 * Phase 00 trusted Cloud Functions handlers (FIREBASE-ARCHITECTURE.md
 * §2/§3.2/§5). Passwords and TOTP codes are verified by Firebase Auth
 * itself (client-side sign-in / reauthentication / Identity Platform
 * TOTP enrollment); these callables never receive a password for
 * credential verification — `bootstrapFirstAdmin` and
 * `consumeInvitation` are the only handlers that set an initial
 * password, through the Admin SDK trusted boundary. Every other
 * handler authenticates the caller token (`checkRevoked = true`),
 * resolves the actor from live Firestore state, runs domain
 * authorization, and records idempotency/audit/rate-limit state.
 */

const MFA_CHALLENGE_TTL_MS = 10 * 60 * 1000;
const SIGN_IN_WINDOW_MS = 15 * 60 * 1000;
const FIELD_EPOCH = '1970-01-01T00:00:00.000Z';

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function authFailureCode(code: string): AuthErrorCode {
  switch (code) {
    case 'RATE_LIMITED':
    case 'SERVICE_UNAVAILABLE':
    case 'INVALID_OR_EXPIRED_PROOF':
    case 'SESSION_EXPIRED':
    case 'SESSION_REVOKED':
      return code;
    default:
      return 'INVALID_CREDENTIALS';
  }
}

function credentialFailure(error: DomainFailure) {
  return {
    code: authFailureCode(error.code),
    retryAfterSeconds: error.retryAfterSeconds,
  };
}

async function actorForSession(session: SessionDoc): Promise<ActorRef> {
  const account = await loadAccount(session.uid);
  if (account?.platformAdmin) {
    return globalAdminActor(session.uid, account.email || session.email);
  }
  const memberships = await loadMembershipsForUser(session.uid);
  const membership =
    (session.activeWorkspaceId
      ? memberships.find(
          (entry) => entry.workspaceId === session.activeWorkspaceId,
        )
      : undefined) ?? memberships.find((entry) => entry.status === 'ACTIVE');
  if (membership && membership.status === 'ACTIVE') {
    return workspaceActor(membership, account?.email ?? session.email);
  }
  if (session.actor) return session.actor;
  throw new DomainFailure('SESSION_REVOKED');
}

function sessionFields(session: SessionDoc): DocumentData {
  return { ...session };
}

async function createSessionDoc(params: {
  readonly uid: string;
  readonly email: string;
  readonly kind: 'ACTIVE' | 'MFA_PENDING';
  readonly actor: ActorRef | null;
  readonly activeWorkspaceId: WorkspaceId | null;
  readonly authenticatedAt: ISODate;
}): Promise<SessionDoc> {
  const ref = db().collection('authSessions').doc();
  const isMfa = params.kind === 'MFA_PENDING';
  const expiresAt = addMs(
    params.authenticatedAt,
    isMfa ? MFA_CHALLENGE_TTL_MS : AUTH_SESSION_MAX_AGE_MS,
  );
  const session: SessionDoc = {
    id: ref.id,
    uid: params.uid,
    email: params.email,
    state: params.kind,
    actor: params.actor,
    activeWorkspaceId: params.activeWorkspaceId,
    authenticatedAt: params.authenticatedAt,
    expiresAt,
    lastActivityAt: params.authenticatedAt,
    lockedAt: null,
    mfaChallengeExpiresAt: isMfa ? expiresAt : null,
    failedUnlockAttempts: 0,
    totpFailedAttempts: 0,
    signedOut: false,
    revokedAt: null,
    createdAt: params.authenticatedAt,
    updatedAt: params.authenticatedAt,
  };
  await ref.set(sessionFields(session));
  return session;
}

async function requireOwnedSession(
  caller: AuthenticatedCaller,
  sessionId: string,
): Promise<SessionDoc> {
  const session = await loadSession(sessionId);
  if (!session || session.uid !== caller.uid) {
    throw new DomainFailure('INVALID_CREDENTIALS');
  }
  return session;
}

function toPublicInvitation(
  docId: string,
  data: DocumentData | undefined,
): AuthInvitation {
  const updatedAt =
    typeof data?.updatedAt === 'string' ? data.updatedAt : FIELD_EPOCH;
  return AuthInvitationSchema.parse({
    id: typeof data?.id === 'string' ? data.id : docId,
    email: data?.email,
    workspaceId: data?.workspaceId,
    purpose: data?.purpose,
    invitedRole: data?.invitedRole,
    invitedByUserId: data?.invitedByUserId,
    status: data?.status,
    issuedAt: data?.issuedAt,
    expiresAt: data?.expiresAt,
    consumedAt: data?.consumedAt ?? null,
    revokedAt: data?.revokedAt ?? null,
    updatedAt,
  });
}

async function loadInvitation(invitationId: string): Promise<{
  readonly ref: DocumentReference;
  readonly invitation: AuthInvitation;
  readonly tokenHash: string | null;
} | null> {
  const ref = db().collection('invitations').doc(invitationId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;
  const data = snapshot.data();
  return {
    ref,
    invitation: toPublicInvitation(snapshot.id, data),
    tokenHash: typeof data?.tokenHash === 'string' ? data.tokenHash : null,
  };
}

async function loadWorkspaceTransfersAllowed(
  workspaceId: WorkspaceId,
): Promise<boolean | null> {
  const snapshot = await db().doc(`workspaces/${workspaceId}`).get();
  if (!snapshot.exists) return null;
  return snapshot.data()?.transfersAllowed === true;
}

async function markExpiredInvitation(
  ref: DocumentReference,
  invitation: AuthInvitation,
  now: ISODate,
): Promise<void> {
  await ref.update({ status: 'EXPIRED', updatedAt: now });
  await recordAudit({
    operation: 'INVITATION_EXPIRED',
    actor: null,
    workspaceId: invitation.workspaceId,
    targetType: 'INVITATION',
    targetId: invitation.id,
    serverTimestamp: now,
  });
}

async function revokeUserSessions(
  uid: string,
  exceptSessionId?: string,
): Promise<void> {
  const query = await db()
    .collection('authSessions')
    .where('uid', '==', uid)
    .get();
  const now = nowIso();
  const writes = query.docs
    .filter(
      (doc) =>
        doc.id !== exceptSessionId &&
        (doc.data().state === 'ACTIVE' || doc.data().state === 'LOCKED'),
    )
    .map((doc) =>
      doc.ref.update({ state: 'REVOKED', revokedAt: now, updatedAt: now }),
    );
  await Promise.all(writes);
}

function paginateItems<T>(
  items: readonly T[],
  cursor: string | undefined,
  limit: number,
): {
  readonly items: T[];
  readonly nextCursor: string | null;
  readonly limit: number;
} {
  let offset = 0;
  if (cursor !== undefined) {
    const match = /^phase00-cursor:(\d+)$/.exec(cursor);
    if (!match) {
      throw new HttpsError('invalid-argument', 'Invalid auth query cursor.');
    }
    offset = Number(match[1]);
  }
  const page = items.slice(offset, offset + limit);
  const nextOffset = offset + page.length;
  return {
    items: [...page],
    nextCursor:
      nextOffset < items.length ? `phase00-cursor:${nextOffset}` : null,
    limit,
  };
}

async function activeOwnerCount(workspaceId: WorkspaceId): Promise<number> {
  const query = await db()
    .collection(`workspaces/${workspaceId}/members`)
    .where('role', '==', 'OWNER')
    .where('status', '==', 'ACTIVE')
    .get();
  return query.size;
}

// ---------------------------------------------------------------------------
// Bootstrap (D8): restricted operator principal, no user ID token.
// ---------------------------------------------------------------------------

export const bootstrapFirstAdmin = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      BootstrapFirstAdminOperationInputSchema,
      request.data,
    );
    const header =
      request.rawRequest?.headers?.['x-phase00-bootstrap-operator-secret'];
    const headerValue = Array.isArray(header) ? header[0] : header;
    const expectedSecret = process.env['PHASE00_BOOTSTRAP_OPERATOR_SECRET'];
    if (!expectedSecret || headerValue !== expectedSecret) {
      return failed<FirstAdminBootstrapState>('FORBIDDEN');
    }

    const now = nowIso();
    const bootstrapRef = db().doc('system/bootstrap');
    const idempotencyRef = db()
      .collection('authIdempotency')
      .doc(bucketKey('bootstrapFirstAdmin', input.idempotencyKey));
    const stored = await idempotencyRef.get();
    if (stored.exists) {
      return stored.data()
        ?.result as AuthOperationResult<FirstAdminBootstrapState>;
    }
    if (await loadAccountByEmail(input.email)) {
      return failed<FirstAdminBootstrapState>('CONFLICT');
    }

    const claimId = randomUUID();
    const claimed = await db().runTransaction(async (tx) => {
      const snapshot = await tx.get(bootstrapRef);
      if (snapshot.exists) return false;
      tx.set(bootstrapRef, {
        status: 'CLAIMED',
        claimId,
        claimedAt: now,
        updatedAt: now,
      });
      return true;
    });
    if (!claimed) return failed<FirstAdminBootstrapState>('CONFLICT');

    let uid: string;
    try {
      const created = await auth().createUser({
        email: input.email,
        password: input.password,
        emailVerified: true,
      });
      uid = created.uid;
    } catch {
      await bootstrapRef
        .update({ status: 'AVAILABLE', claimId: null, updatedAt: nowIso() })
        .catch(() => undefined);
      return failed<FirstAdminBootstrapState>('CONFLICT');
    }

    const state: FirstAdminBootstrapState = {
      status: 'COMPLETED',
      completedAt: now,
      completedByUserId: uid,
    };
    const result: AuthOperationResult<FirstAdminBootstrapState> = {
      outcome: 'SUCCEEDED',
      value: state,
    };
    await db().runTransaction(async (tx) => {
      const claim = await tx.get(bootstrapRef);
      if (!claim.exists || claim.data()?.claimId !== claimId) {
        throw new DomainFailure('CONFLICT');
      }
      tx.set(db().collection('accounts').doc(uid), {
        email: input.email,
        status: 'ACTIVE',
        platformAdmin: true,
        totpStatus: 'NOT_ENROLLED',
        totpEnrolledAt: null,
        passwordSetAt: now,
        passwordChangedAt: null,
        authVersion: 0,
        createdAt: now,
        updatedAt: now,
      });
      tx.set(bootstrapRef, {
        status: 'COMPLETED',
        claimId,
        completedAt: now,
        completedByUserId: uid,
        updatedAt: now,
      });
      auditInTx(tx, {
        operation: 'ADMIN_BOOTSTRAP_COMPLETED',
        actor: null,
        workspaceId: null,
        targetType: 'BOOTSTRAP',
        targetId: uid,
        serverTimestamp: now,
      });
      tx.set(idempotencyRef, {
        operation: 'bootstrapFirstAdmin',
        key: input.idempotencyKey,
        result,
        createdAt: now,
      });
    });
    return result;
  } catch (error) {
    if (error instanceof DomainFailure) return failed(error.code);
    throw error;
  }
});

// ---------------------------------------------------------------------------
// Session establishment and TOTP (D4/D7/D10). Password/TOTP proof happens
// in Firebase Auth on the client; these handlers accept the resulting
// verified tokens and maintain server-side session state.
// ---------------------------------------------------------------------------

const EstablishSessionInputSchema = z
  .object({
    activeWorkspaceId: WorkspaceIdSchema.nullable().optional(),
  })
  .strict();

export const establishSession = onCall(
  async (request): Promise<EmailPasswordSignInResult> => {
    try {
      const input = parseCallableInput(
        EstablishSessionInputSchema,
        request.data,
      );
      const caller = await authenticate(request);
      const signInBucket = bucketKey('signin', caller.uid);
      const cooldown = await rateLimitRetryAfter(signInBucket);
      if (cooldown !== null) {
        return {
          outcome: 'FAILED',
          error: { code: 'RATE_LIMITED', retryAfterSeconds: cooldown },
        };
      }
      const failSignIn = async (
        code: 'INVALID_CREDENTIALS',
      ): Promise<EmailPasswordSignInResult> => {
        const retryAfter = await recordRateLimitFailure(signInBucket, {
          maxAttempts: 5,
          windowMs: SIGN_IN_WINDOW_MS,
          cooldownBaseSeconds: 60,
        });
        return retryAfter !== null
          ? {
              outcome: 'FAILED',
              error: { code: 'RATE_LIMITED', retryAfterSeconds: retryAfter },
            }
          : { outcome: 'FAILED', error: { code } };
      };

      const account = await loadAccount(caller.uid);
      if (!account || account.status !== 'ACTIVE') {
        // Sanitized diagnostic: uid/status only, no credentials.
        console.warn(
          `establishSession account lookup failed uid=${caller.uid} found=${account !== null} status=${account?.status ?? 'none'}`,
        );
        return failSignIn('INVALID_CREDENTIALS');
      }
      const now = nowIso();
      await clearRateLimit(signInBucket);

      if (account.platformAdmin) {
        const fullyAuthenticated =
          hasTotpSecondFactor(caller) && account.totpStatus === 'ENROLLED';
        const actor = globalAdminActor(caller.uid, account.email);
        const session = await createSessionDoc({
          uid: caller.uid,
          email: account.email,
          kind: fullyAuthenticated ? 'ACTIVE' : 'MFA_PENDING',
          actor,
          activeWorkspaceId: input.activeWorkspaceId ?? null,
          authenticatedAt: now,
        });
        const domainState = sessionToDomainState(session, actor, now);
        return fullyAuthenticated
          ? {
              outcome: 'AUTHENTICATED',
              session: domainState as Extract<
                AuthSessionState,
                { status: 'ACTIVE' }
              >,
            }
          : {
              outcome: 'MFA_PENDING',
              session: domainState as Extract<
                AuthSessionState,
                { status: 'MFA_PENDING' }
              >,
            };
      }

      const memberships = await loadMembershipsForUser(caller.uid);
      const chosen =
        (input.activeWorkspaceId
          ? memberships.find(
              (entry) => entry.workspaceId === input.activeWorkspaceId,
            )
          : undefined) ??
        memberships.find((entry) => entry.status === 'ACTIVE');
      if (!chosen || chosen.status !== 'ACTIVE') {
        return failSignIn('INVALID_CREDENTIALS');
      }
      const actor = workspaceActor(chosen, account.email);
      const session = await createSessionDoc({
        uid: caller.uid,
        email: account.email,
        kind: 'ACTIVE',
        actor,
        activeWorkspaceId: chosen.workspaceId,
        authenticatedAt: now,
      });
      return {
        outcome: 'AUTHENTICATED',
        session: sessionToDomainState(session, actor, now) as Extract<
          AuthSessionState,
          { status: 'ACTIVE' }
        >,
      };
    } catch (error) {
      if (error instanceof DomainFailure) {
        return { outcome: 'FAILED', error: credentialFailure(error) };
      }
      throw error;
    }
  },
);

const EnrollTotpInputSchema = z
  .object({
    sessionId: z.string().trim().min(1),
    idempotencyKey: z.string().trim().min(1).max(128),
  })
  .strict();

export const enrollTotp = onCall(
  async (request): Promise<AuthOperationResult<TotpCredentialMetadata>> => {
    try {
      const input = parseCallableInput(EnrollTotpInputSchema, request.data);
      const caller = await authenticate(request);
      const session = await requireOwnedSession(caller, input.sessionId);
      const account = await loadAccount(caller.uid);
      if (!account?.platformAdmin)
        return failed<TotpCredentialMetadata>('FORBIDDEN');
      const state = effectiveSessionState(session, nowIso());
      if (state === 'EXPIRED')
        return failed<TotpCredentialMetadata>('SESSION_EXPIRED');
      if (state === 'REVOKED')
        return failed<TotpCredentialMetadata>('SESSION_REVOKED');
      if (state !== 'MFA_PENDING' && state !== 'ACTIVE') {
        return failed<TotpCredentialMetadata>('UNAUTHENTICATED');
      }
      if (!hasTotpSecondFactor(caller)) {
        return failed<TotpCredentialMetadata>('INVALID_OR_EXPIRED_PROOF');
      }

      const now = nowIso();
      const alreadyEnrolled = account.totpStatus === 'ENROLLED';
      const result = await runIdempotent<TotpCredentialMetadata>(
        'enrollTotp',
        input.idempotencyKey,
        async (tx) => {
          const accountRef = db().collection('accounts').doc(caller.uid);
          const accountSnap = await tx.get(accountRef);
          const current = accountSnap.exists
            ? (accountSnap.data() as DocumentData)
            : {};
          const wasEnrolled = current['totpStatus'] === 'ENROLLED';
          const enrolledAt =
            typeof current['totpEnrolledAt'] === 'string'
              ? (current['totpEnrolledAt'] as ISODate)
              : now;
          if (!wasEnrolled) {
            tx.update(accountRef, {
              totpStatus: 'ENROLLED',
              totpEnrolledAt: enrolledAt,
              updatedAt: now,
            });
            auditInTx(tx, {
              operation: 'ADMIN_TOTP_ENROLLED',
              actor: globalAdminActor(caller.uid, account.email),
              workspaceId: null,
              targetType: 'ACCOUNT',
              targetId: caller.uid,
              serverTimestamp: now,
            });
          }
          return TotpCredentialMetadataSchema.parse({
            userId: caller.uid,
            status: 'ENROLLED',
            enrolledAt,
            updatedAt: now,
          });
        },
      );
      if (!alreadyEnrolled && result.outcome === 'SUCCEEDED') {
        await auth().setCustomUserClaims(caller.uid, {
          platformAdmin: true,
          authVersion: account.authVersion + 1,
        });
      }
      return result;
    } catch (error) {
      if (error instanceof DomainFailure)
        return failed(error.code, error.retryAfterSeconds);
      throw error;
    }
  },
);

const VerifyTotpInputSchema = z
  .object({ sessionId: z.string().trim().min(1) })
  .strict();

export const verifyTotpChallenge = onCall(
  async (request): Promise<TotpChallengeResult> => {
    try {
      const input = parseCallableInput(VerifyTotpInputSchema, request.data);
      const caller = await authenticate(request);
      const session = await loadSession(input.sessionId);
      if (!session || session.uid !== caller.uid) {
        return {
          outcome: 'FAILED',
          error: { code: 'INVALID_OR_EXPIRED_PROOF' },
        };
      }
      const account = await loadAccount(caller.uid);
      if (!account?.platformAdmin) {
        return {
          outcome: 'FAILED',
          error: { code: 'INVALID_OR_EXPIRED_PROOF' },
        };
      }
      const signInBucket = bucketKey('signin', caller.uid);
      const cooldown = await rateLimitRetryAfter(signInBucket);
      if (cooldown !== null) {
        return {
          outcome: 'FAILED',
          error: { code: 'RATE_LIMITED', retryAfterSeconds: cooldown },
        };
      }

      const now = nowIso();
      const state = effectiveSessionState(session, now);
      if (state === 'EXPIRED') {
        return { outcome: 'FAILED', error: { code: 'SESSION_EXPIRED' } };
      }
      if (state === 'REVOKED') {
        return { outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } };
      }
      if (state !== 'MFA_PENDING') {
        return {
          outcome: 'FAILED',
          error: { code: 'INVALID_OR_EXPIRED_PROOF' },
        };
      }

      if (hasTotpSecondFactor(caller) && account.totpStatus === 'ENROLLED') {
        const actor = globalAdminActor(caller.uid, account.email);
        await db().runTransaction(async (tx) => {
          const ref = db().collection('authSessions').doc(session.id);
          const snapshot = await tx.get(ref);
          if (!snapshot.exists || snapshot.data()?.state !== 'MFA_PENDING') {
            throw new DomainFailure('INVALID_OR_EXPIRED_PROOF');
          }
          tx.update(ref, {
            state: 'ACTIVE',
            actor,
            activeWorkspaceId: null,
            expiresAt: addMs(session.authenticatedAt, AUTH_SESSION_MAX_AGE_MS),
            mfaChallengeExpiresAt: null,
            lastActivityAt: now,
            totpFailedAttempts: 0,
            updatedAt: now,
          });
        });
        const updated: SessionDoc = {
          ...session,
          state: 'ACTIVE',
          actor,
          activeWorkspaceId: null,
          expiresAt: addMs(session.authenticatedAt, AUTH_SESSION_MAX_AGE_MS),
          mfaChallengeExpiresAt: null,
          lastActivityAt: now,
          totpFailedAttempts: 0,
          updatedAt: now,
        };
        return {
          outcome: 'AUTHENTICATED',
          session: sessionToDomainState(updated, actor, now) as Extract<
            AuthSessionState,
            { status: 'ACTIVE' }
          >,
        };
      }

      // Token carries no TOTP second factor (or account unenrolled):
      // count the failed attempt on the pending session.
      let attempts = session.totpFailedAttempts;
      await db().runTransaction(async (tx) => {
        const ref = db().collection('authSessions').doc(session.id);
        const snapshot = await tx.get(ref);
        const snapshotData = snapshot.data();
        const current =
          typeof snapshotData?.totpFailedAttempts === 'number'
            ? snapshotData.totpFailedAttempts
            : session.totpFailedAttempts;
        attempts = current + 1;
        if (attempts >= 5) {
          tx.update(ref, {
            state: 'REVOKED',
            revokedAt: now,
            totpFailedAttempts: attempts,
            updatedAt: now,
          });
        } else {
          tx.update(ref, { totpFailedAttempts: attempts, updatedAt: now });
        }
      });
      if (attempts >= 5) {
        const bucketRef = db().collection('authRateLimits').doc(signInBucket);
        const bucketSnap = await bucketRef.get();
        const bucketData = bucketSnap.data();
        const episodes =
          typeof bucketData?.episodes === 'number' ? bucketData.episodes : 0;
        const retryAfterSeconds = 60;
        await bucketRef.set(
          {
            attempts: 0,
            windowStart: now,
            cooldownUntil: addMs(now, retryAfterSeconds * 1000),
            episodes: episodes + 1,
            updatedAt: now,
          },
          { merge: true },
        );
        return {
          outcome: 'FAILED',
          error: { code: 'RATE_LIMITED', retryAfterSeconds },
        };
      }
      return {
        outcome: 'FAILED',
        error: { code: 'INVALID_OR_EXPIRED_PROOF' },
      };
    } catch (error) {
      if (error instanceof DomainFailure) {
        return { outcome: 'FAILED', error: credentialFailure(error) };
      }
      throw error;
    }
  },
);

const UnlockPasswordInputSchema = z
  .object({ sessionId: z.string().trim().min(1) })
  .strict();

export const unlockPassword = onCall(
  async (request): Promise<PasswordUnlockResult> => {
    try {
      const input = parseCallableInput(UnlockPasswordInputSchema, request.data);
      const caller = await authenticate(request);
      const session = await loadSession(input.sessionId);
      if (!session || session.uid !== caller.uid) {
        return { outcome: 'FAILED', error: { code: 'INVALID_CREDENTIALS' } };
      }
      const now = nowIso();
      const state = effectiveSessionState(session, now);
      if (state === 'EXPIRED') {
        return { outcome: 'FAILED', error: { code: 'SESSION_EXPIRED' } };
      }
      if (state === 'REVOKED') {
        return { outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } };
      }
      if (state !== 'LOCKED') {
        return { outcome: 'FAILED', error: { code: 'INVALID_CREDENTIALS' } };
      }

      const account = await loadAccount(caller.uid);
      if (!account || account.status !== 'ACTIVE') {
        await db().collection('authSessions').doc(session.id).update({
          state: 'REVOKED',
          revokedAt: now,
          updatedAt: now,
        });
        return { outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } };
      }

      const lockedAtMs = Date.parse(session.lockedAt ?? session.lastActivityAt);
      const freshReauth =
        caller.authTimeMs > 0 && caller.authTimeMs >= lockedAtMs - 5000;
      if (!freshReauth) {
        let attempts = session.failedUnlockAttempts;
        await db().runTransaction(async (tx) => {
          const ref = db().collection('authSessions').doc(session.id);
          const snapshot = await tx.get(ref);
          const snapshotData = snapshot.data();
          const current =
            typeof snapshotData?.failedUnlockAttempts === 'number'
              ? snapshotData.failedUnlockAttempts
              : session.failedUnlockAttempts;
          attempts = current + 1;
          if (attempts >= 5) {
            tx.update(ref, {
              state: 'REVOKED',
              revokedAt: now,
              failedUnlockAttempts: attempts,
              updatedAt: now,
            });
          } else {
            tx.update(ref, { failedUnlockAttempts: attempts, updatedAt: now });
          }
        });
        return { outcome: 'FAILED', error: { code: 'INVALID_CREDENTIALS' } };
      }

      const actor = await actorForSession(session);
      if (actor.scope === 'WORKSPACE') {
        const memberships = await loadMembershipsForUser(caller.uid);
        const membership = memberships.find(
          (entry) => entry.workspaceId === actor.workspaceId,
        );
        if (!membership || membership.status !== 'ACTIVE') {
          await db().collection('authSessions').doc(session.id).update({
            state: 'REVOKED',
            revokedAt: now,
            updatedAt: now,
          });
          return { outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } };
        }
      }
      await db().collection('authSessions').doc(session.id).update({
        state: 'ACTIVE',
        lockedAt: null,
        failedUnlockAttempts: 0,
        lastActivityAt: now,
        updatedAt: now,
      });
      const updated: SessionDoc = {
        ...session,
        state: 'ACTIVE',
        lockedAt: null,
        failedUnlockAttempts: 0,
        lastActivityAt: now,
        updatedAt: now,
      };
      return {
        outcome: 'UNLOCKED',
        session: sessionToDomainState(updated, actor, now) as Extract<
          AuthSessionState,
          { status: 'ACTIVE' }
        >,
      };
    } catch (error) {
      if (error instanceof DomainFailure) {
        return { outcome: 'FAILED', error: credentialFailure(error) };
      }
      throw error;
    }
  },
);

export const lockSession = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      LockSessionOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const session = await requireOwnedSession(caller, input.sessionId);
    const now = nowIso();
    const state = effectiveSessionState(session, now);
    if (state === 'LOCKED') {
      const actor = await actorForSession(session);
      return succeeded(sessionToDomainState(session, actor, now));
    }
    if (state === 'EXPIRED') return failed('SESSION_EXPIRED');
    if (state === 'REVOKED') return failed('SESSION_REVOKED');
    if (state !== 'ACTIVE') return failed('UNAUTHENTICATED');
    const account = await loadAccount(caller.uid);
    if (!account || account.status !== 'ACTIVE') {
      return failed('SESSION_REVOKED');
    }
    const actor = await actorForSession(session);
    return runIdempotent('lockSession', input.idempotencyKey, async (tx) => {
      const ref = db().collection('authSessions').doc(session.id);
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) throw new DomainFailure('UNAUTHENTICATED');
      tx.update(ref, { state: 'LOCKED', lockedAt: now, updatedAt: now });
      const updated: SessionDoc = {
        ...session,
        state: 'LOCKED',
        lockedAt: now,
        updatedAt: now,
      };
      return sessionToDomainState(updated, actor, now);
    });
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const refreshSession = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      RefreshSessionOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const session = await loadSession(input.sessionId);
    if (!session) return failed<AuthSessionState>('UNAUTHENTICATED');
    if (session.uid !== caller.uid) {
      const resolution = await resolveActor(caller);
      if (resolution.context.actor.scope !== 'GLOBAL') {
        return failed<AuthSessionState>('FORBIDDEN');
      }
    }
    const now = nowIso();
    const state = effectiveSessionState(session, now);
    if (state === 'EXPIRED') return failed<AuthSessionState>('SESSION_EXPIRED');
    if (state === 'REVOKED') return failed<AuthSessionState>('SESSION_REVOKED');
    if (state === 'UNAUTHENTICATED')
      return failed<AuthSessionState>('UNAUTHENTICATED');

    const account = await loadAccount(session.uid);
    let actor: ActorRef | null = null;
    try {
      actor = await actorForSession(session);
    } catch {
      actor = null;
    }
    const membershipActive =
      !actor ||
      actor.scope === 'GLOBAL' ||
      (await loadMembershipsForUser(session.uid)).some(
        (entry) =>
          entry.workspaceId === actor.workspaceId && entry.status === 'ACTIVE',
      );
    if (!account || account.status !== 'ACTIVE' || !membershipActive) {
      await db().collection('authSessions').doc(session.id).update({
        state: 'REVOKED',
        revokedAt: now,
        updatedAt: now,
      });
      return failed<AuthSessionState>('SESSION_REVOKED');
    }
    if (!actor) return failed<AuthSessionState>('SESSION_REVOKED');

    if (state === 'MFA_PENDING') {
      return succeeded(sessionToDomainState(session, actor, now));
    }
    return runIdempotent<AuthSessionState>(
      'refreshSession',
      input.idempotencyKey,
      async (tx) => {
        const ref = db().collection('authSessions').doc(session.id);
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) throw new DomainFailure('UNAUTHENTICATED');
        const updated: SessionDoc = {
          ...session,
          lastActivityAt: state === 'ACTIVE' ? now : session.lastActivityAt,
          updatedAt: now,
        };
        if (state === 'ACTIVE') {
          tx.update(ref, { lastActivityAt: now, updatedAt: now });
        }
        return sessionToDomainState(updated, actor, now);
      },
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const signOut = onCall(async (request) => {
  try {
    const input = parseCallableInput(SignOutOperationInputSchema, request.data);
    const caller = await authenticate(request);
    const session = await loadSession(input.sessionId);
    if (!session) return failed<UnauthenticatedSessionState>('UNAUTHENTICATED');
    if (session.uid !== caller.uid) {
      const resolution = await resolveActor(caller);
      if (resolution.context.actor.scope !== 'GLOBAL') {
        return failed<UnauthenticatedSessionState>('FORBIDDEN');
      }
    }
    const now = nowIso();
    return runIdempotent<UnauthenticatedSessionState>(
      'signOut',
      input.idempotencyKey,
      async (tx) => {
        const ref = db().collection('authSessions').doc(session.id);
        const snapshot = await tx.get(ref);
        if (!snapshot.exists) throw new DomainFailure('UNAUTHENTICATED');
        const currentState = snapshot.data()?.state;
        if (
          currentState === 'ACTIVE' ||
          currentState === 'LOCKED' ||
          currentState === 'MFA_PENDING'
        ) {
          tx.update(ref, {
            state: 'REVOKED',
            signedOut: true,
            revokedAt: now,
            updatedAt: now,
          });
        }
        return { status: 'UNAUTHENTICATED' as const };
      },
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const revokeSession = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      RevokeSessionOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const target = await loadSession(input.sessionId);
    if (!target) return failed('FORBIDDEN');
    const resolution = await resolveActor(caller);
    const memberships = await loadMembershipsForUser(target.uid);
    const actor = resolution.context.actor;
    const targetMembership =
      actor.scope === 'WORKSPACE'
        ? (memberships.find(
            (entry) => entry.workspaceId === actor.workspaceId,
          ) ?? null)
        : target.activeWorkspaceId
          ? (memberships.find(
              (entry) => entry.workspaceId === target.activeWorkspaceId,
            ) ?? null)
          : null;
    const decision = authorize(resolution.context, 'REVOKE_SESSION', {
      targetUserId: target.uid,
      targetMembership,
    });
    const now = nowIso();
    return runIdempotent('revokeSession', input.idempotencyKey, async (tx) => {
      const ref = db().collection('authSessions').doc(target.id);
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) throw new DomainFailure('FORBIDDEN');
      const currentState = snapshot.data()?.state as string | undefined;
      const outcome = checkExpectation<AuthSessionState['status']>({
        currentStatus:
          (currentState as AuthSessionState['status']) ?? 'REVOKED',
        currentUpdatedAt: null,
        expectedStatus: input.expectedStatus,
        appliedStatus: 'REVOKED',
        idempotencyKey: input.idempotencyKey,
      });
      if (outcome === 'PROCEED') {
        tx.update(ref, { state: 'REVOKED', revokedAt: now, updatedAt: now });
        if (decision.allowed && decision.auditRequired) {
          auditInTx(tx, {
            operation: 'SESSION_REVOKED',
            actor: resolution.context.actor,
            workspaceId:
              resolution.context.actor.scope === 'WORKSPACE'
                ? resolution.context.actor.workspaceId
                : target.activeWorkspaceId,
            targetType: 'SESSION',
            targetId: target.id,
            serverTimestamp: now,
          });
        }
      }
      return RevokedSessionStateSchema.parse({
        status: 'REVOKED',
        id: target.id,
        userId: target.uid,
        email: target.email,
        authenticatedAt: target.authenticatedAt,
        expiresAt: target.expiresAt,
      });
    });
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const readSession = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      ReadSessionOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const session = await loadSession(input.sessionId);
    if (!session) return failed<AuthSessionState>('UNAUTHENTICATED');
    if (session.uid !== caller.uid) {
      const resolution = await resolveActor(caller);
      if (resolution.context.actor.scope !== 'GLOBAL') {
        return failed<AuthSessionState>('FORBIDDEN');
      }
    }
    let actor: ActorRef | null = session.actor;
    try {
      actor = await actorForSession(session);
    } catch {
      actor = session.actor;
    }
    return succeeded(sessionToDomainState(session, actor, nowIso()));
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

// ---------------------------------------------------------------------------
// Credential change and password reset (post-reauth / Admin SDK links)
// ---------------------------------------------------------------------------

const ChangePasswordInputSchema = z
  .object({
    sessionId: z.string().trim().min(1).optional(),
    idempotencyKey: z.string().trim().min(1).max(128),
  })
  .strict();

export const changePassword = onCall(async (request) => {
  try {
    const input = parseCallableInput(ChangePasswordInputSchema, request.data);
    const caller = await authenticate(request);
    const resolution = await resolveActor(caller);
    const now = nowIso();
    const freshReauth =
      caller.authTimeMs > 0 &&
      caller.authTimeMs >= Date.parse(now) - 10 * 60 * 1000;
    if (!freshReauth)
      return failed<PasswordCredentialMetadata>('INVALID_OR_EXPIRED_PROOF');
    const accountRef = db().collection('accounts').doc(caller.uid);
    const result = await runIdempotent<PasswordCredentialMetadata>(
      'changePassword',
      input.idempotencyKey,
      async (tx) => {
        const snapshot = await tx.get(accountRef);
        if (!snapshot.exists) throw new DomainFailure('SESSION_REVOKED');
        const data = snapshot.data() as DocumentData;
        const passwordSetAt =
          typeof data['passwordSetAt'] === 'string'
            ? (data['passwordSetAt'] as ISODate)
            : now;
        tx.update(accountRef, {
          passwordSetAt,
          passwordChangedAt: now,
          authVersion:
            (typeof data['authVersion'] === 'number'
              ? data['authVersion']
              : 0) + 1,
          updatedAt: now,
        });
        auditInTx(tx, {
          operation: 'PASSWORD_CHANGED',
          actor: resolution.context.actor,
          workspaceId:
            resolution.context.actor.scope === 'WORKSPACE'
              ? resolution.context.actor.workspaceId
              : null,
          targetType: 'ACCOUNT',
          targetId: caller.uid,
          serverTimestamp: now,
        });
        return PasswordCredentialMetadataSchema.parse({
          userId: caller.uid,
          passwordSetAt,
          passwordChangedAt: now,
          failedAttempts: 0,
          cooldownUntil: null,
          updatedAt: now,
        });
      },
    );
    if (result.outcome === 'SUCCEEDED') {
      await auth()
        .revokeRefreshTokens(caller.uid)
        .catch(() => undefined);
      await revokeUserSessions(caller.uid, input.sessionId);
    }
    return result;
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const requestPasswordReset = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      PasswordResetRequestInputSchema,
      request.data,
    );
    const allowed = await recordWindowedAttempt(
      bucketKey('password-reset', input.email),
      3,
      15 * 60 * 1000,
    );
    if (allowed) {
      const found = await loadAccountByEmail(input.email);
      if (found) {
        await auth()
          .generatePasswordResetLink(input.email)
          .catch(() => undefined);
        await recordAudit({
          operation: 'PASSWORD_RESET_INITIATED',
          actor: null,
          workspaceId: null,
          targetType: 'ACCOUNT',
          targetId: found.uid,
        });
      }
    }
    return succeeded<AcceptedOperation>(
      AcceptedOperationSchema.parse({ accepted: true }),
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const initiateAdminPasswordReset = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      InitiateAdminPasswordResetOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const resolution = await resolveActor(caller);
    authorize(resolution.context, 'INITIATE_PASSWORD_RESET');
    const target = await loadAccount(input.targetUserId);
    if (!target) return failed<AcceptedOperation>('FORBIDDEN');
    const now = nowIso();
    const result = await runIdempotent<AcceptedOperation>(
      'initiateAdminPasswordReset',
      input.idempotencyKey,
      async (tx) => {
        auditInTx(tx, {
          operation: 'PASSWORD_RESET_INITIATED',
          actor: resolution.context.actor,
          workspaceId:
            resolution.context.actor.scope === 'WORKSPACE'
              ? resolution.context.actor.workspaceId
              : null,
          targetType: 'ACCOUNT',
          targetId: input.targetUserId,
          serverTimestamp: now,
        });
        return AcceptedOperationSchema.parse({ accepted: true });
      },
    );
    if (result.outcome === 'SUCCEEDED' && target.email) {
      await auth()
        .generatePasswordResetLink(target.email)
        .catch(() => undefined);
    }
    return result;
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

// ---------------------------------------------------------------------------
// Invitations (7-day, email-bound, one-time; hashed tokens only)
// ---------------------------------------------------------------------------

export interface IssuedInvitationResult {
  readonly invitation: AuthInvitation;
  readonly invitationToken: string;
}

function canManageInvitation(
  actor: ActorRef,
  invitation: AuthInvitation,
): boolean {
  if (actor.scope === 'GLOBAL') return true;
  return (
    actor.workspaceRole === 'OWNER' &&
    actor.workspaceId === invitation.workspaceId &&
    invitation.invitedByUserId === actor.userId
  );
}

export const issueInvitation = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      IssueInvitationOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const workspaceSnap = await db()
      .doc(`workspaces/${input.workspaceId}`)
      .get();
    if (!workspaceSnap.exists)
      return failed<IssuedInvitationResult>('FORBIDDEN');
    const onboarding = workspaceSnap.data()?.onboardingStatus;
    const resolution = await resolveActor(caller, input.workspaceId);
    const { actor } = resolution.context;
    if (input.purpose === 'WORKSPACE_MEMBER' && onboarding === 'PENDING') {
      return failed<IssuedInvitationResult>('FORBIDDEN');
    }
    if (
      input.purpose === 'INITIAL_WORKSPACE_OWNER' &&
      onboarding !== 'PENDING'
    ) {
      return failed<IssuedInvitationResult>('CONFLICT');
    }
    if (
      input.purpose === 'INITIAL_WORKSPACE_OWNER' &&
      actor.scope !== 'GLOBAL'
    ) {
      return failed<IssuedInvitationResult>('FORBIDDEN');
    }
    authorize(resolution.context, 'INVITE_WORKSPACE_MEMBER', {
      targetWorkspaceId: input.workspaceId,
    });

    const now = nowIso();
    const existingAccount = await loadAccountByEmail(input.email);
    if (existingAccount && existingAccount.account.status === 'ACTIVE') {
      return failed<IssuedInvitationResult>('CONFLICT');
    }
    const pending = await db()
      .collection('invitations')
      .where('email', '==', input.email)
      .where('workspaceId', '==', input.workspaceId)
      .where('status', '==', 'PENDING')
      .get();
    for (const doc of pending.docs) {
      const invitation = toPublicInvitation(doc.id, doc.data());
      if (isInvitationExpired(invitation, now)) {
        await markExpiredInvitation(doc.ref, invitation, now);
      } else {
        return failed<IssuedInvitationResult>('CONFLICT');
      }
    }

    const token = randomBytes(32).toString('hex');
    return runIdempotent<IssuedInvitationResult>(
      'issueInvitation',
      input.idempotencyKey,
      async (tx) => {
        const ref = db().collection('invitations').doc();
        const invitation: AuthInvitation = AuthInvitationSchema.parse({
          id: ref.id,
          email: input.email,
          workspaceId: input.workspaceId,
          purpose: input.purpose,
          invitedRole: input.invitedRole,
          invitedByUserId: actor.userId,
          status: 'PENDING',
          issuedAt: now,
          expiresAt: addMs(now, AUTH_INVITATION_TTL_MS),
          consumedAt: null,
          revokedAt: null,
          updatedAt: now,
        });
        tx.set(ref, { ...invitation, tokenHash: sha256Hex(token) });
        auditInTx(tx, {
          operation: 'INVITATION_ISSUED',
          actor,
          workspaceId: input.workspaceId,
          targetType: 'INVITATION',
          targetId: invitation.id,
          serverTimestamp: now,
        });
        return { invitation, invitationToken: token };
      },
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const revokeInvitation = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      RevokeInvitationOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const loaded = await loadInvitation(input.invitationId);
    if (!loaded) return failed<AuthInvitation>('FORBIDDEN');
    const resolution = await resolveActor(
      caller,
      loaded.invitation.workspaceId,
    );
    if (!canManageInvitation(resolution.context.actor, loaded.invitation)) {
      return failed<AuthInvitation>('FORBIDDEN');
    }
    const now = nowIso();
    if (
      loaded.invitation.status === 'PENDING' &&
      isInvitationExpired(loaded.invitation, now)
    ) {
      await markExpiredInvitation(loaded.ref, loaded.invitation, now);
      loaded.invitation.status = 'EXPIRED';
    }
    return runIdempotent<AuthInvitation>(
      'revokeInvitation',
      input.idempotencyKey,
      async (tx) => {
        const snapshot = await tx.get(loaded.ref);
        if (!snapshot.exists) throw new DomainFailure('FORBIDDEN');
        const current = toPublicInvitation(snapshot.id, snapshot.data());
        const outcome = checkExpectation({
          currentStatus: current.status,
          currentUpdatedAt: current.updatedAt,
          expectedStatus: input.expectedStatus,
          expectedUpdatedAt: input.expectedUpdatedAt,
          appliedStatus: 'REVOKED',
          idempotencyKey: input.idempotencyKey,
        });
        if (outcome === 'ALREADY_APPLIED') return current;
        tx.update(loaded.ref, {
          status: 'REVOKED',
          revokedAt: now,
          updatedAt: now,
        });
        auditInTx(tx, {
          operation: 'INVITATION_REVOKED',
          actor: resolution.context.actor,
          workspaceId: current.workspaceId,
          targetType: 'INVITATION',
          targetId: current.id,
          serverTimestamp: now,
        });
        return AuthInvitationSchema.parse({
          ...current,
          status: 'REVOKED',
          revokedAt: now,
          updatedAt: now,
        });
      },
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const reissueInvitation = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      ReissueInvitationOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const loaded = await loadInvitation(input.invitationId);
    if (!loaded) return failed<IssuedInvitationResult>('FORBIDDEN');
    const resolution = await resolveActor(
      caller,
      loaded.invitation.workspaceId,
    );
    if (!canManageInvitation(resolution.context.actor, loaded.invitation)) {
      return failed<IssuedInvitationResult>('FORBIDDEN');
    }
    const now = nowIso();
    let previous = loaded.invitation;
    if (previous.status === 'PENDING' && isInvitationExpired(previous, now)) {
      await markExpiredInvitation(loaded.ref, previous, now);
      previous = { ...previous, status: 'EXPIRED', updatedAt: now };
    }
    const outcome = checkExpectation({
      currentStatus: previous.status,
      currentUpdatedAt: previous.updatedAt,
      expectedStatus: input.expectedStatus,
      expectedUpdatedAt: input.expectedUpdatedAt,
      appliedStatus: 'REVOKED',
      idempotencyKey: input.idempotencyKey,
    });
    if (
      outcome === 'ALREADY_APPLIED' ||
      (previous.status !== 'PENDING' && previous.status !== 'EXPIRED')
    ) {
      return failed<IssuedInvitationResult>('CONFLICT');
    }
    const reissueBucket = bucketKey('invitation-reissue', previous.email);
    const allowed = await recordWindowedAttempt(
      reissueBucket,
      5,
      24 * 60 * 60 * 1000,
    );
    if (!allowed) {
      const bucketSnap = await db()
        .collection('authRateLimits')
        .doc(reissueBucket)
        .get();
      const windowStart = bucketSnap.data()?.windowStart;
      const retryAfterSeconds =
        typeof windowStart === 'string'
          ? Math.max(
              0,
              Math.ceil(
                (Date.parse(windowStart) +
                  24 * 60 * 60 * 1000 -
                  Date.parse(now)) /
                  1000,
              ),
            )
          : 3600;
      return failed<IssuedInvitationResult>('RATE_LIMITED', retryAfterSeconds);
    }

    const token = randomBytes(32).toString('hex');
    const wasPending = previous.status === 'PENDING';
    return runIdempotent<IssuedInvitationResult>(
      'reissueInvitation',
      input.idempotencyKey,
      async (tx) => {
        const snapshot = await tx.get(loaded.ref);
        if (!snapshot.exists) throw new DomainFailure('FORBIDDEN');
        if (wasPending) {
          tx.update(loaded.ref, {
            status: 'REVOKED',
            revokedAt: now,
            updatedAt: now,
          });
          auditInTx(tx, {
            operation: 'INVITATION_REVOKED',
            actor: resolution.context.actor,
            workspaceId: previous.workspaceId,
            targetType: 'INVITATION',
            targetId: previous.id,
            serverTimestamp: now,
          });
        }
        const ref = db().collection('invitations').doc();
        const replacement: AuthInvitation = AuthInvitationSchema.parse({
          id: ref.id,
          email: previous.email,
          workspaceId: previous.workspaceId,
          purpose: previous.purpose,
          invitedRole: previous.invitedRole,
          invitedByUserId: resolution.context.actor.userId,
          status: 'PENDING',
          issuedAt: now,
          expiresAt: addMs(now, AUTH_INVITATION_TTL_MS),
          consumedAt: null,
          revokedAt: null,
          updatedAt: now,
        });
        tx.set(ref, { ...replacement, tokenHash: sha256Hex(token) });
        auditInTx(tx, {
          operation: 'INVITATION_REISSUED',
          actor: resolution.context.actor,
          workspaceId: replacement.workspaceId,
          targetType: 'INVITATION',
          targetId: replacement.id,
          metadata: { supersedesInvitationId: previous.id },
          serverTimestamp: now,
        });
        return { invitation: replacement, invitationToken: token };
      },
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const consumeInvitation = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      ConsumeInvitationOperationInputSchema,
      request.data,
    );
    const idempotencyRef = db()
      .collection('authIdempotency')
      .doc(bucketKey('consumeInvitation', input.idempotencyKey));
    const stored = await idempotencyRef.get();
    if (stored.exists) {
      return stored.data()?.result as AuthOperationResult<AuthSessionState>;
    }

    const now = nowIso();
    const tokenHash = sha256Hex(input.invitationToken);
    const found = await db()
      .collection('invitations')
      .where('tokenHash', '==', tokenHash)
      .limit(1)
      .get();
    const doc = found.docs[0];
    if (!doc) return failed<AuthSessionState>('INVALID_OR_EXPIRED_PROOF');
    let invitation = toPublicInvitation(doc.id, doc.data());
    if (
      invitation.status === 'PENDING' &&
      isInvitationExpired(invitation, now)
    ) {
      await markExpiredInvitation(doc.ref, invitation, now);
      return failed<AuthSessionState>('INVALID_OR_EXPIRED_PROOF');
    }
    if (invitation.status !== 'PENDING' || invitation.email !== input.email) {
      return failed<AuthSessionState>('INVALID_OR_EXPIRED_PROOF');
    }
    const workspaceRef = db().doc(`workspaces/${invitation.workspaceId}`);
    const workspaceSnap = await workspaceRef.get();
    if (!workspaceSnap.exists) {
      return failed<AuthSessionState>('INVALID_OR_EXPIRED_PROOF');
    }
    if (
      invitation.purpose === 'WORKSPACE_MEMBER' &&
      workspaceSnap.data()?.onboardingStatus !== 'ACTIVE'
    ) {
      return failed<AuthSessionState>('FORBIDDEN');
    }
    const existingAccount = await loadAccountByEmail(input.email);
    if (
      existingAccount &&
      existingAccount.account.status !== 'PENDING_ACTIVATION'
    ) {
      return failed<AuthSessionState>('INVALID_OR_EXPIRED_PROOF');
    }

    // Claim the invitation transactionally before creating the Auth user.
    const claimed = await db().runTransaction(async (tx) => {
      const snapshot = await tx.get(doc.ref);
      if (!snapshot.exists) throw new DomainFailure('INVALID_OR_EXPIRED_PROOF');
      const current = toPublicInvitation(snapshot.id, snapshot.data());
      if (current.status !== 'PENDING' || current.email !== input.email) {
        throw new DomainFailure('INVALID_OR_EXPIRED_PROOF');
      }
      if (isInvitationExpired(current, now)) {
        throw new DomainFailure('INVALID_OR_EXPIRED_PROOF');
      }
      invitation = current;
      tx.update(doc.ref, {
        status: 'CONSUMED',
        consumedAt: now,
        updatedAt: now,
      });
      return true;
    });
    if (!claimed) return failed<AuthSessionState>('INVALID_OR_EXPIRED_PROOF');

    let uid: string;
    try {
      const created = await auth().createUser({
        email: input.email,
        password: input.password,
        emailVerified: true,
      });
      uid = created.uid;
    } catch {
      const existing = await auth().getUserByEmail(input.email);
      await auth().updateUser(existing.uid, {
        password: input.password,
        emailVerified: true,
      });
      uid = existing.uid;
    }

    const membership: WorkspaceMembership = WorkspaceMembershipSchema.parse({
      id: uid,
      userId: uid,
      workspaceId: invitation.workspaceId,
      role: invitation.invitedRole,
      status: 'ACTIVE',
      joinedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    const actor: ActorRef = {
      scope: 'WORKSPACE',
      userId: uid,
      email: input.email,
      workspaceId: invitation.workspaceId,
      workspaceRole: membership.role,
    };
    const sessionRef = db().collection('authSessions').doc();
    const session: SessionDoc = {
      id: sessionRef.id,
      uid,
      email: input.email,
      state: 'ACTIVE',
      actor,
      activeWorkspaceId: invitation.workspaceId,
      authenticatedAt: now,
      expiresAt: addMs(now, AUTH_SESSION_MAX_AGE_MS),
      lastActivityAt: now,
      lockedAt: null,
      mfaChallengeExpiresAt: null,
      failedUnlockAttempts: 0,
      totpFailedAttempts: 0,
      signedOut: false,
      revokedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const domainState = sessionToDomainState(session, actor, now);
    const result: AuthOperationResult<AuthSessionState> = {
      outcome: 'SUCCEEDED',
      value: domainState,
    };
    const accountRef = db().collection('accounts').doc(uid);
    const membershipRef = workspaceRef.collection('members').doc(uid);
    const activateWorkspace =
      invitation.purpose === 'INITIAL_WORKSPACE_OWNER' &&
      workspaceSnap.data()?.onboardingStatus === 'PENDING';
    await db().runTransaction(async (tx) => {
      const accountSnap = await tx.get(accountRef);
      const accountData = accountSnap.data();
      const createdAt =
        typeof accountData?.createdAt === 'string'
          ? accountData.createdAt
          : now;
      tx.set(accountRef, {
        email: input.email,
        status: 'ACTIVE',
        platformAdmin: accountData?.platformAdmin === true,
        totpStatus:
          typeof accountData?.totpStatus === 'string'
            ? accountData.totpStatus
            : 'NOT_ENROLLED',
        totpEnrolledAt: accountData?.totpEnrolledAt ?? null,
        passwordSetAt: accountData?.passwordSetAt ?? now,
        passwordChangedAt: accountData?.passwordChangedAt ?? null,
        authVersion:
          typeof accountData?.authVersion === 'number'
            ? accountData.authVersion
            : 0,
        createdAt,
        updatedAt: now,
      });
      tx.set(membershipRef, { ...membership });
      if (activateWorkspace) {
        tx.update(workspaceRef, { onboardingStatus: 'ACTIVE', updatedAt: now });
      }
      auditInTx(tx, {
        operation: 'INVITATION_CONSUMED',
        actor,
        workspaceId: invitation.workspaceId,
        targetType: 'INVITATION',
        targetId: invitation.id,
        serverTimestamp: now,
      });
      auditInTx(tx, {
        operation: 'ACCOUNT_ACTIVATED',
        actor,
        workspaceId: invitation.workspaceId,
        targetType: 'ACCOUNT',
        targetId: uid,
        serverTimestamp: now,
      });
      auditInTx(tx, {
        operation: 'MEMBERSHIP_ACTIVATED',
        actor,
        workspaceId: invitation.workspaceId,
        targetType: 'MEMBERSHIP',
        targetId: membership.id,
        serverTimestamp: now,
      });
      if (activateWorkspace) {
        auditInTx(tx, {
          operation: 'WORKSPACE_ACTIVATED',
          actor,
          workspaceId: invitation.workspaceId,
          targetType: 'WORKSPACE',
          targetId: invitation.workspaceId,
          serverTimestamp: now,
        });
      }
      tx.set(sessionRef, sessionFields(session));
      tx.set(idempotencyRef, {
        operation: 'consumeInvitation',
        key: input.idempotencyKey,
        result,
        createdAt: now,
      });
    });
    return result;
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

// ---------------------------------------------------------------------------
// Membership, transfer, recovery, and account revocation
// ---------------------------------------------------------------------------

async function findMembershipDoc(membershipId: string): Promise<{
  readonly ref: DocumentReference;
  readonly membership: WorkspaceMembership;
} | null> {
  const byField = await db()
    .collectionGroup('members')
    .where('id', '==', membershipId)
    .limit(1)
    .get();
  const found = byField.docs[0];
  if (found) {
    return {
      ref: found.ref,
      membership: toMembership(
        found.id,
        found.ref.parent.parent?.id ?? '',
        found.data(),
      ),
    };
  }
  const scan = await db().collectionGroup('members').limit(100).get();
  const match = scan.docs.find((doc) => doc.id === membershipId);
  if (!match) return null;
  return {
    ref: match.ref,
    membership: toMembership(
      match.id,
      match.ref.parent.parent?.id ?? '',
      match.data(),
    ),
  };
}

export const suspendMembership = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      SuspendMembershipOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    return await applyMembershipTransition(caller, input, 'SUSPEND');
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const revokeMembership = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      RevokeMembershipOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    return await applyMembershipTransition(caller, input, 'REVOKE');
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

async function applyMembershipTransition(
  caller: AuthenticatedCaller,
  input:
    | z.infer<typeof SuspendMembershipOperationInputSchema>
    | z.infer<typeof RevokeMembershipOperationInputSchema>,
  mode: 'SUSPEND' | 'REVOKE',
): Promise<AuthOperationResult<WorkspaceMembership>> {
  const operationName =
    mode === 'SUSPEND' ? 'suspendMembership' : 'revokeMembership';
  const located = await findMembershipDoc(input.membershipId);
  if (!located) return failed<WorkspaceMembership>('FORBIDDEN');
  const resolution = await resolveActor(caller, located.membership.workspaceId);
  const workspaceSnap = await db()
    .doc(`workspaces/${located.membership.workspaceId}`)
    .get();
  if (workspaceSnap.data()?.onboardingStatus === 'PENDING') {
    return failed<WorkspaceMembership>('FORBIDDEN');
  }
  authorize(
    resolution.context,
    mode === 'SUSPEND' ? 'SUSPEND_WORKSPACE_MEMBER' : 'REVOKE_WORKSPACE_MEMBER',
    {
      targetWorkspaceId: located.membership.workspaceId,
      targetMembership: located.membership,
      activeOwnerCount: await activeOwnerCount(located.membership.workspaceId),
    },
  );
  const appliedStatus: MembershipStatus =
    mode === 'SUSPEND' ? 'SUSPENDED' : 'REVOKED';
  const now = nowIso();
  const result = await runIdempotent<WorkspaceMembership>(
    operationName,
    input.idempotencyKey,
    async (tx) => {
      const snapshot = await tx.get(located.ref);
      if (!snapshot.exists) throw new DomainFailure('FORBIDDEN');
      const current = toMembership(
        snapshot.id,
        located.membership.workspaceId,
        snapshot.data(),
      );
      const outcome = checkExpectation({
        currentStatus: current.status,
        currentUpdatedAt: current.updatedAt,
        expectedStatus: input.expectedStatus,
        expectedUpdatedAt: input.expectedUpdatedAt,
        appliedStatus,
        idempotencyKey: input.idempotencyKey,
      });
      if (outcome === 'ALREADY_APPLIED') return current;
      tx.update(located.ref, { status: appliedStatus, updatedAt: now });
      auditInTx(tx, {
        operation:
          mode === 'SUSPEND' ? 'MEMBERSHIP_SUSPENDED' : 'MEMBERSHIP_REVOKED',
        actor: resolution.context.actor,
        workspaceId: current.workspaceId,
        targetType: 'MEMBERSHIP',
        targetId: current.id,
        serverTimestamp: now,
      });
      return WorkspaceMembershipSchema.parse({
        ...current,
        status: appliedStatus,
        updatedAt: now,
      });
    },
  );
  if (result.outcome === 'SUCCEEDED') {
    await revokeUserSessions(located.membership.userId);
  }
  return result;
}

export const transferWorkspaceAccess = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      TransferWorkspaceAccessOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const workspaceRef = db().doc(`workspaces/${input.workspaceId}`);
    const workspaceSnap = await workspaceRef.get();
    if (!workspaceSnap.exists) return failed<WorkspaceMembership>('FORBIDDEN');
    const resolution = await resolveActor(caller, input.workspaceId);
    if (workspaceSnap.data()?.onboardingStatus === 'PENDING') {
      return failed<WorkspaceMembership>('FORBIDDEN');
    }
    const targetAccount = await loadAccount(input.toUserId);
    if (!targetAccount || targetAccount.status !== 'ACTIVE') {
      return failed<WorkspaceMembership>('FORBIDDEN');
    }
    authorize(resolution.context, 'TRANSFER_WORKSPACE_ACCESS', {
      targetWorkspaceId: input.workspaceId,
      targetUserId: input.toUserId,
      targetRole: input.role,
      workspaceTransfersAllowed:
        workspaceSnap.data()?.transfersAllowed === true,
    });
    const now = nowIso();
    return runIdempotent<WorkspaceMembership>(
      'transferWorkspaceAccess',
      input.idempotencyKey,
      async (tx) => {
        const membershipRef = workspaceRef
          .collection('members')
          .doc(input.toUserId);
        const snapshot = await tx.get(membershipRef);
        const existing = snapshot.exists
          ? toMembership(snapshot.id, input.workspaceId, snapshot.data())
          : null;
        if (input.expectedStatus !== undefined) {
          if (!existing) throw new DomainFailure('CONFLICT');
          const outcome = evaluateStateExpectation({
            currentStatus: existing.status,
            currentUpdatedAt: existing.updatedAt,
            expectation: {
              idempotencyKey: input.idempotencyKey,
              expectedStatus: input.expectedStatus,
              expectedUpdatedAt: input.expectedUpdatedAt,
            },
            appliedStatus: 'ACTIVE',
          });
          if (outcome.outcome === 'CONFLICT')
            throw new DomainFailure('CONFLICT');
          if (
            outcome.outcome === 'ALREADY_APPLIED' &&
            (input.expectedStatus !== existing.status ||
              (input.expectedUpdatedAt !== undefined &&
                input.expectedUpdatedAt !== existing.updatedAt))
          ) {
            throw new DomainFailure('CONFLICT');
          }
        } else if (
          input.expectedUpdatedAt !== undefined &&
          existing &&
          input.expectedUpdatedAt !== existing.updatedAt
        ) {
          throw new DomainFailure('CONFLICT');
        }
        const created = !existing;
        const membership: WorkspaceMembership = WorkspaceMembershipSchema.parse(
          {
            id: existing?.id ?? input.toUserId,
            userId: input.toUserId,
            workspaceId: input.workspaceId,
            role: input.role,
            status: 'ACTIVE',
            joinedAt: existing?.joinedAt ?? now,
            createdAt: existing?.createdAt ?? now,
            updatedAt: now,
          },
        );
        tx.set(membershipRef, { ...membership });
        if (created) {
          auditInTx(tx, {
            operation: 'MEMBERSHIP_CREATED',
            actor: resolution.context.actor,
            workspaceId: input.workspaceId,
            targetType: 'MEMBERSHIP',
            targetId: membership.id,
            serverTimestamp: now,
          });
        }
        auditInTx(tx, {
          operation: 'WORKSPACE_ACCESS_TRANSFERRED',
          actor: resolution.context.actor,
          workspaceId: input.workspaceId,
          targetType: 'MEMBERSHIP',
          targetId: membership.id,
          metadata: { toUserId: input.toUserId, role: input.role },
          serverTimestamp: now,
        });
        return membership;
      },
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const updateWorkspaceTransferPermission = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      UpdateWorkspaceTransferPermissionOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const workspaceRef = db().doc(`workspaces/${input.workspaceId}`);
    const workspaceSnap = await workspaceRef.get();
    if (!workspaceSnap.exists) return failed<AcceptedOperation>('FORBIDDEN');
    const resolution = await resolveActor(caller, input.workspaceId);
    if (workspaceSnap.data()?.onboardingStatus === 'PENDING') {
      return failed<AcceptedOperation>('FORBIDDEN');
    }
    authorize(resolution.context, 'UPDATE_TRANSFER_PERMISSION', {
      targetWorkspaceId: input.workspaceId,
    });
    const now = nowIso();
    return runIdempotent<AcceptedOperation>(
      'updateWorkspaceTransferPermission',
      input.idempotencyKey,
      async (tx) => {
        const snapshot = await tx.get(workspaceRef);
        if (!snapshot.exists) throw new DomainFailure('FORBIDDEN');
        tx.update(workspaceRef, {
          transfersAllowed: input.transfersAllowed,
          updatedAt: now,
        });
        auditInTx(tx, {
          operation: 'WORKSPACE_TRANSFER_PERMISSION_UPDATED',
          actor: resolution.context.actor,
          workspaceId: input.workspaceId,
          targetType: 'WORKSPACE',
          targetId: input.workspaceId,
          metadata: { transfersAllowed: input.transfersAllowed },
          serverTimestamp: now,
        });
        return AcceptedOperationSchema.parse({ accepted: true });
      },
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const performAdminSupportRecovery = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      RecoverAdminSupportOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const resolution = await resolveActor(caller);
    authorize(resolution.context, 'ADMIN_SUPPORT_RECOVERY', {
      targetUserId: input.targetAdminUserId,
      approverUserId: input.approverUserId,
    });
    const target = await loadAccount(input.targetAdminUserId);
    const approver = await loadAccount(input.approverUserId);
    if (
      !target?.platformAdmin ||
      !approver?.platformAdmin ||
      approver.status !== 'ACTIVE'
    ) {
      return failed<AcceptedOperation>('FORBIDDEN');
    }
    const now = nowIso();
    const reinstated = target.status !== 'ACTIVE';
    return runIdempotent<AcceptedOperation>(
      'performAdminSupportRecovery',
      input.idempotencyKey,
      async (tx) => {
        const targetRef = db()
          .collection('accounts')
          .doc(input.targetAdminUserId);
        const snapshot = await tx.get(targetRef);
        if (!snapshot.exists) throw new DomainFailure('FORBIDDEN');
        if (reinstated) {
          tx.update(targetRef, { status: 'ACTIVE', updatedAt: now });
        }
        auditInTx(tx, {
          operation: 'ADMIN_SUPPORT_RECOVERY_COMPLETED',
          actor: resolution.context.actor,
          workspaceId: null,
          targetType: 'ACCOUNT',
          targetId: input.targetAdminUserId,
          metadata: { approverUserId: input.approverUserId },
          serverTimestamp: now,
        });
        if (reinstated) {
          auditInTx(tx, {
            operation: 'ACCOUNT_REINSTATED',
            actor: resolution.context.actor,
            workspaceId: null,
            targetType: 'ACCOUNT',
            targetId: input.targetAdminUserId,
            serverTimestamp: now,
          });
        }
        return AcceptedOperationSchema.parse({ accepted: true });
      },
    );
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const revokeAccountAccess = onCall(async (request) => {
  try {
    const input = parseCallableInput(
      RevokeAccountAccessOperationInputSchema,
      request.data,
    );
    const caller = await authenticate(request);
    const resolution = await resolveActor(caller);
    authorize(resolution.context, 'REVOKE_ACCOUNT_ACCESS');
    const target = await loadAccount(input.userId);
    if (!target || target.status === 'DELETED') {
      return failed<AcceptedOperation>('FORBIDDEN');
    }
    if (input.userId === caller.uid) {
      return failed<AcceptedOperation>('FORBIDDEN');
    }
    const now = nowIso();
    const alreadyRevoked = target.status === 'REVOKED';
    const result = await runIdempotent<AcceptedOperation>(
      'revokeAccountAccess',
      input.idempotencyKey,
      async (tx) => {
        const targetRef = db().collection('accounts').doc(input.userId);
        const snapshot = await tx.get(targetRef);
        if (!snapshot.exists) throw new DomainFailure('FORBIDDEN');
        if (!alreadyRevoked) {
          tx.update(targetRef, { status: 'REVOKED', updatedAt: now });
          auditInTx(tx, {
            operation: 'ACCOUNT_REVOKED',
            actor: resolution.context.actor,
            workspaceId: null,
            targetType: 'ACCOUNT',
            targetId: input.userId,
            serverTimestamp: now,
          });
        }
        return AcceptedOperationSchema.parse({ accepted: true });
      },
    );
    if (result.outcome === 'SUCCEEDED') {
      await auth()
        .revokeRefreshTokens(input.userId)
        .catch(() => undefined);
      await revokeUserSessions(input.userId);
    }
    return result;
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

// ---------------------------------------------------------------------------
// Tenant-safe queries (authorizeAuthTenantQuery before any read)
// ---------------------------------------------------------------------------

async function resolveQueryActor(
  caller: AuthenticatedCaller,
  workspaceId: WorkspaceId | null,
): Promise<ResolvedActor> {
  const resolution = await resolveActor(caller, workspaceId);
  authorizeTenantQuery(resolution.context, workspaceId);
  if (resolution.context.actor.scope === 'WORKSPACE') {
    const workspaceSnap = await db()
      .doc(`workspaces/${resolution.context.actor.workspaceId}`)
      .get();
    if (workspaceSnap.data()?.onboardingStatus === 'PENDING') {
      throw new DomainFailure('FORBIDDEN');
    }
  }
  return resolution;
}

export const listWorkspaceMemberships = onCall(async (request) => {
  try {
    const query = parseCallableInput(
      WorkspaceMembershipQuerySchema,
      request.data,
    );
    const caller = await authenticate(request);
    await resolveQueryActor(caller, query.workspaceId);
    let docs;
    if (query.workspaceId !== null) {
      docs = (
        await db().collection(`workspaces/${query.workspaceId}/members`).get()
      ).docs;
    } else {
      docs = (await db().collectionGroup('members').get()).docs;
    }
    const filtered = docs
      .map((doc) =>
        toMembership(
          doc.id,
          doc.ref.parent.parent?.id ?? query.workspaceId ?? '',
          doc.data(),
        ),
      )
      .filter(
        (membership) =>
          (query.status === undefined || membership.status === query.status) &&
          (query.role === undefined || membership.role === query.role) &&
          (query.userId === undefined || membership.userId === query.userId),
      )
      .sort((a, b) =>
        a.createdAt === b.createdAt
          ? a.id.localeCompare(b.id)
          : a.createdAt.localeCompare(b.createdAt),
      );
    return succeeded(paginateItems(filtered, query.cursor, query.limit));
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const listInvitations = onCall(async (request) => {
  try {
    const query = parseCallableInput(AuthInvitationQuerySchema, request.data);
    const caller = await authenticate(request);
    await resolveQueryActor(caller, query.workspaceId);
    const now = nowIso();
    let snapshot;
    if (query.workspaceId !== null) {
      snapshot = await db()
        .collection('invitations')
        .where('workspaceId', '==', query.workspaceId)
        .get();
    } else {
      snapshot = await db().collection('invitations').get();
    }
    const invitations: AuthInvitation[] = [];
    for (const doc of snapshot.docs) {
      let invitation = toPublicInvitation(doc.id, doc.data());
      if (
        invitation.status === 'PENDING' &&
        isInvitationExpired(invitation, now)
      ) {
        await markExpiredInvitation(doc.ref, invitation, now);
        invitation = { ...invitation, status: 'EXPIRED', updatedAt: now };
      }
      invitations.push(invitation);
    }
    const filtered = invitations
      .filter(
        (invitation) =>
          (query.status === undefined || invitation.status === query.status) &&
          (query.purpose === undefined ||
            invitation.purpose === query.purpose) &&
          (query.invitedRole === undefined ||
            invitation.invitedRole === query.invitedRole) &&
          (query.email === undefined || invitation.email === query.email),
      )
      .sort((a, b) =>
        a.issuedAt === b.issuedAt
          ? a.id.localeCompare(b.id)
          : a.issuedAt.localeCompare(b.issuedAt),
      );
    return succeeded(paginateItems(filtered, query.cursor, query.limit));
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});

export const listAuthAuditEvents = onCall(async (request) => {
  try {
    const query = parseCallableInput(AuthAuditQuerySchema, request.data);
    const caller = await authenticate(request);
    await resolveQueryActor(caller, query.workspaceId);
    let snapshot;
    if (query.workspaceId !== null) {
      snapshot = await db()
        .collection('authAuditEvents')
        .where('workspaceId', '==', query.workspaceId)
        .get();
    } else {
      snapshot = await db().collection('authAuditEvents').get();
    }
    const events = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: typeof data['id'] === 'string' ? data['id'] : doc.id,
          actor: data['actor'] ?? null,
          workspaceId: data['workspaceId'] ?? null,
          operation: data['operation'],
          targetType: data['targetType'],
          targetId: data['targetId'],
          serverTimestamp:
            typeof data['serverTimestamp'] === 'string'
              ? data['serverTimestamp']
              : FIELD_EPOCH,
          metadata: data['metadata'] ?? null,
        } as AuthAuditEvent;
      })
      .filter(
        (event) =>
          (query.operation === undefined ||
            event.operation === query.operation) &&
          (query.targetType === undefined ||
            event.targetType === query.targetType) &&
          (query.targetId === undefined || event.targetId === query.targetId) &&
          (query.actorUserId === undefined ||
            event.actor?.userId === query.actorUserId) &&
          (query.fromTimestamp === undefined ||
            event.serverTimestamp >= query.fromTimestamp) &&
          (query.toTimestamp === undefined ||
            event.serverTimestamp <= query.toTimestamp),
      )
      .sort((a, b) => a.serverTimestamp.localeCompare(b.serverTimestamp));
    return succeeded(paginateItems(events, query.cursor, query.limit));
  } catch (error) {
    if (error instanceof DomainFailure)
      return failed(error.code, error.retryAfterSeconds);
    throw error;
  }
});
