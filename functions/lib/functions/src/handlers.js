"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listAuthAuditEvents = exports.listInvitations = exports.listWorkspaceMemberships = exports.revokeAccountAccess = exports.performAdminSupportRecovery = exports.updateWorkspaceTransferPermission = exports.transferWorkspaceAccess = exports.revokeMembership = exports.suspendMembership = exports.consumeInvitation = exports.reissueInvitation = exports.revokeInvitation = exports.issueInvitation = exports.initiateAdminPasswordReset = exports.requestPasswordReset = exports.changePassword = exports.readSession = exports.revokeSession = exports.signOut = exports.refreshSession = exports.lockSession = exports.unlockPassword = exports.verifyTotpChallenge = exports.enrollTotp = exports.establishSession = exports.bootstrapFirstAdmin = void 0;
const node_crypto_1 = require("node:crypto");
const domain_1 = require("@console/domain");
const https_1 = require("firebase-functions/v2/https");
const zod_1 = require("zod");
const trusted_boundary_1 = require("./trusted-boundary");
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
function sha256Hex(value) {
    return (0, node_crypto_1.createHash)('sha256').update(value, 'utf8').digest('hex');
}
function authFailureCode(code) {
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
function credentialFailure(error) {
    return {
        code: authFailureCode(error.code),
        retryAfterSeconds: error.retryAfterSeconds,
    };
}
async function actorForSession(session) {
    const account = await (0, trusted_boundary_1.loadAccount)(session.uid);
    if (account?.platformAdmin) {
        return (0, trusted_boundary_1.globalAdminActor)(session.uid, account.email || session.email);
    }
    const memberships = await (0, trusted_boundary_1.loadMembershipsForUser)(session.uid);
    const membership = (session.activeWorkspaceId
        ? memberships.find((entry) => entry.workspaceId === session.activeWorkspaceId)
        : undefined) ?? memberships.find((entry) => entry.status === 'ACTIVE');
    if (membership && membership.status === 'ACTIVE') {
        return (0, trusted_boundary_1.workspaceActor)(membership, account?.email ?? session.email);
    }
    if (session.actor)
        return session.actor;
    throw new trusted_boundary_1.DomainFailure('SESSION_REVOKED');
}
function sessionFields(session) {
    return { ...session };
}
async function createSessionDoc(params) {
    const ref = (0, trusted_boundary_1.db)().collection('authSessions').doc();
    const isMfa = params.kind === 'MFA_PENDING';
    const expiresAt = (0, trusted_boundary_1.addMs)(params.authenticatedAt, isMfa ? MFA_CHALLENGE_TTL_MS : domain_1.AUTH_SESSION_MAX_AGE_MS);
    const session = {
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
async function requireOwnedSession(caller, sessionId) {
    const session = await (0, trusted_boundary_1.loadSession)(sessionId);
    if (!session || session.uid !== caller.uid) {
        throw new trusted_boundary_1.DomainFailure('INVALID_CREDENTIALS');
    }
    return session;
}
function toPublicInvitation(docId, data) {
    const updatedAt = typeof data?.updatedAt === 'string' ? data.updatedAt : FIELD_EPOCH;
    return domain_1.AuthInvitationSchema.parse({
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
async function loadInvitation(invitationId) {
    const ref = (0, trusted_boundary_1.db)().collection('invitations').doc(invitationId);
    const snapshot = await ref.get();
    if (!snapshot.exists)
        return null;
    return {
        ref,
        invitation: toPublicInvitation(snapshot.id, snapshot.data()),
        tokenHash: typeof snapshot.data()?.tokenHash === 'string'
            ? snapshot.data().tokenHash
            : null,
    };
}
async function loadWorkspaceTransfersAllowed(workspaceId) {
    const snapshot = await (0, trusted_boundary_1.db)().doc(`workspaces/${workspaceId}`).get();
    if (!snapshot.exists)
        return null;
    return snapshot.data()?.transfersAllowed === true;
}
async function markExpiredInvitation(ref, invitation, now) {
    await ref.update({ status: 'EXPIRED', updatedAt: now });
    await (0, trusted_boundary_1.recordAudit)({
        operation: 'INVITATION_EXPIRED',
        actor: null,
        workspaceId: invitation.workspaceId,
        targetType: 'INVITATION',
        targetId: invitation.id,
        serverTimestamp: now,
    });
}
async function revokeUserSessions(uid, exceptSessionId) {
    const query = await (0, trusted_boundary_1.db)()
        .collection('authSessions')
        .where('uid', '==', uid)
        .get();
    const now = (0, trusted_boundary_1.nowIso)();
    const writes = query.docs
        .filter((doc) => doc.id !== exceptSessionId &&
        (doc.data().state === 'ACTIVE' || doc.data().state === 'LOCKED'))
        .map((doc) => doc.ref.update({ state: 'REVOKED', revokedAt: now, updatedAt: now }));
    await Promise.all(writes);
}
function paginateItems(items, cursor, limit) {
    let offset = 0;
    if (cursor !== undefined) {
        const match = /^phase00-cursor:(\d+)$/.exec(cursor);
        if (!match) {
            throw new https_1.HttpsError('invalid-argument', 'Invalid auth query cursor.');
        }
        offset = Number(match[1]);
    }
    const page = items.slice(offset, offset + limit);
    const nextOffset = offset + page.length;
    return {
        items: [...page],
        nextCursor: nextOffset < items.length ? `phase00-cursor:${nextOffset}` : null,
        limit,
    };
}
async function activeOwnerCount(workspaceId) {
    const query = await (0, trusted_boundary_1.db)()
        .collection(`workspaces/${workspaceId}/members`)
        .where('role', '==', 'OWNER')
        .where('status', '==', 'ACTIVE')
        .get();
    return query.size;
}
// ---------------------------------------------------------------------------
// Bootstrap (D8): restricted operator principal, no user ID token.
// ---------------------------------------------------------------------------
exports.bootstrapFirstAdmin = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.BootstrapFirstAdminOperationInputSchema, request.data);
        const header = request.rawRequest?.headers?.['x-phase00-bootstrap-operator-secret'];
        const headerValue = Array.isArray(header) ? header[0] : header;
        const expectedSecret = process.env['PHASE00_BOOTSTRAP_OPERATOR_SECRET'];
        if (!expectedSecret || headerValue !== expectedSecret) {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        const now = (0, trusted_boundary_1.nowIso)();
        const bootstrapRef = (0, trusted_boundary_1.db)().doc('system/bootstrap');
        const idempotencyRef = (0, trusted_boundary_1.db)()
            .collection('authIdempotency')
            .doc((0, trusted_boundary_1.bucketKey)('bootstrapFirstAdmin', input.idempotencyKey));
        const stored = await idempotencyRef.get();
        if (stored.exists) {
            return stored.data()
                ?.result;
        }
        if (await (0, trusted_boundary_1.loadAccountByEmail)(input.email)) {
            return (0, trusted_boundary_1.failed)('CONFLICT');
        }
        const claimId = (0, node_crypto_1.randomUUID)();
        const claimed = await (0, trusted_boundary_1.db)().runTransaction(async (tx) => {
            const snapshot = await tx.get(bootstrapRef);
            if (snapshot.exists)
                return false;
            tx.set(bootstrapRef, {
                status: 'CLAIMED',
                claimId,
                claimedAt: now,
                updatedAt: now,
            });
            return true;
        });
        if (!claimed)
            return (0, trusted_boundary_1.failed)('CONFLICT');
        let uid;
        try {
            const created = await (0, trusted_boundary_1.auth)().createUser({
                email: input.email,
                password: input.password,
                emailVerified: true,
            });
            uid = created.uid;
        }
        catch {
            await bootstrapRef
                .update({ status: 'AVAILABLE', claimId: null, updatedAt: (0, trusted_boundary_1.nowIso)() })
                .catch(() => undefined);
            return (0, trusted_boundary_1.failed)('CONFLICT');
        }
        const state = {
            status: 'COMPLETED',
            completedAt: now,
            completedByUserId: uid,
        };
        const result = {
            outcome: 'SUCCEEDED',
            value: state,
        };
        await (0, trusted_boundary_1.db)().runTransaction(async (tx) => {
            const claim = await tx.get(bootstrapRef);
            if (!claim.exists || claim.data()?.claimId !== claimId) {
                throw new trusted_boundary_1.DomainFailure('CONFLICT');
            }
            tx.set((0, trusted_boundary_1.db)().collection('accounts').doc(uid), {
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
            (0, trusted_boundary_1.auditInTx)(tx, {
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
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code);
        throw error;
    }
});
// ---------------------------------------------------------------------------
// Session establishment and TOTP (D4/D7/D10). Password/TOTP proof happens
// in Firebase Auth on the client; these handlers accept the resulting
// verified tokens and maintain server-side session state.
// ---------------------------------------------------------------------------
const EstablishSessionInputSchema = zod_1.z
    .object({
    activeWorkspaceId: domain_1.WorkspaceIdSchema.nullable().optional(),
})
    .strict();
exports.establishSession = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(EstablishSessionInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const signInBucket = (0, trusted_boundary_1.bucketKey)('signin', caller.uid);
        const cooldown = await (0, trusted_boundary_1.rateLimitRetryAfter)(signInBucket);
        if (cooldown !== null) {
            return {
                outcome: 'FAILED',
                error: { code: 'RATE_LIMITED', retryAfterSeconds: cooldown },
            };
        }
        const failSignIn = async (code) => {
            const retryAfter = await (0, trusted_boundary_1.recordRateLimitFailure)(signInBucket, {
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
        const account = await (0, trusted_boundary_1.loadAccount)(caller.uid);
        if (!account || account.status !== 'ACTIVE') {
            return failSignIn('INVALID_CREDENTIALS');
        }
        const now = (0, trusted_boundary_1.nowIso)();
        await (0, trusted_boundary_1.clearRateLimit)(signInBucket);
        if (account.platformAdmin) {
            const fullyAuthenticated = (0, trusted_boundary_1.hasTotpSecondFactor)(caller) && account.totpStatus === 'ENROLLED';
            const actor = (0, trusted_boundary_1.globalAdminActor)(caller.uid, account.email);
            const session = await createSessionDoc({
                uid: caller.uid,
                email: account.email,
                kind: fullyAuthenticated ? 'ACTIVE' : 'MFA_PENDING',
                actor,
                activeWorkspaceId: input.activeWorkspaceId ?? null,
                authenticatedAt: now,
            });
            const domainState = (0, trusted_boundary_1.sessionToDomainState)(session, actor, now);
            return fullyAuthenticated
                ? {
                    outcome: 'AUTHENTICATED',
                    session: domainState,
                }
                : {
                    outcome: 'MFA_PENDING',
                    session: domainState,
                };
        }
        const memberships = await (0, trusted_boundary_1.loadMembershipsForUser)(caller.uid);
        const chosen = (input.activeWorkspaceId
            ? memberships.find((entry) => entry.workspaceId === input.activeWorkspaceId)
            : undefined) ??
            memberships.find((entry) => entry.status === 'ACTIVE');
        if (!chosen || chosen.status !== 'ACTIVE') {
            return failSignIn('INVALID_CREDENTIALS');
        }
        const actor = (0, trusted_boundary_1.workspaceActor)(chosen, account.email);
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
            session: (0, trusted_boundary_1.sessionToDomainState)(session, actor, now),
        };
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure) {
            return { outcome: 'FAILED', error: credentialFailure(error) };
        }
        throw error;
    }
});
const EnrollTotpInputSchema = zod_1.z
    .object({
    sessionId: zod_1.z.string().trim().min(1),
    idempotencyKey: zod_1.z.string().trim().min(1).max(128),
})
    .strict();
exports.enrollTotp = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(EnrollTotpInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const session = await requireOwnedSession(caller, input.sessionId);
        const account = await (0, trusted_boundary_1.loadAccount)(caller.uid);
        if (!account?.platformAdmin)
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        const state = (0, trusted_boundary_1.effectiveSessionState)(session, (0, trusted_boundary_1.nowIso)());
        if (state === 'EXPIRED')
            return (0, trusted_boundary_1.failed)('SESSION_EXPIRED');
        if (state === 'REVOKED')
            return (0, trusted_boundary_1.failed)('SESSION_REVOKED');
        if (state !== 'MFA_PENDING' && state !== 'ACTIVE') {
            return (0, trusted_boundary_1.failed)('UNAUTHENTICATED');
        }
        if (!(0, trusted_boundary_1.hasTotpSecondFactor)(caller)) {
            return (0, trusted_boundary_1.failed)('INVALID_OR_EXPIRED_PROOF');
        }
        const now = (0, trusted_boundary_1.nowIso)();
        const alreadyEnrolled = account.totpStatus === 'ENROLLED';
        const result = await (0, trusted_boundary_1.runIdempotent)('enrollTotp', input.idempotencyKey, async (tx) => {
            const accountRef = (0, trusted_boundary_1.db)().collection('accounts').doc(caller.uid);
            const accountSnap = await tx.get(accountRef);
            const current = accountSnap.exists
                ? accountSnap.data()
                : {};
            const wasEnrolled = current['totpStatus'] === 'ENROLLED';
            const enrolledAt = typeof current['totpEnrolledAt'] === 'string'
                ? current['totpEnrolledAt']
                : now;
            if (!wasEnrolled) {
                tx.update(accountRef, {
                    totpStatus: 'ENROLLED',
                    totpEnrolledAt: enrolledAt,
                    updatedAt: now,
                });
                (0, trusted_boundary_1.auditInTx)(tx, {
                    operation: 'ADMIN_TOTP_ENROLLED',
                    actor: (0, trusted_boundary_1.globalAdminActor)(caller.uid, account.email),
                    workspaceId: null,
                    targetType: 'ACCOUNT',
                    targetId: caller.uid,
                    serverTimestamp: now,
                });
            }
            return domain_1.TotpCredentialMetadataSchema.parse({
                userId: caller.uid,
                status: 'ENROLLED',
                enrolledAt,
                updatedAt: now,
            });
        });
        if (!alreadyEnrolled && result.outcome === 'SUCCEEDED') {
            await (0, trusted_boundary_1.auth)().setCustomUserClaims(caller.uid, {
                platformAdmin: true,
                authVersion: account.authVersion + 1,
            });
        }
        return result;
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
const VerifyTotpInputSchema = zod_1.z
    .object({ sessionId: zod_1.z.string().trim().min(1) })
    .strict();
exports.verifyTotpChallenge = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(VerifyTotpInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const session = await (0, trusted_boundary_1.loadSession)(input.sessionId);
        if (!session || session.uid !== caller.uid) {
            return {
                outcome: 'FAILED',
                error: { code: 'INVALID_OR_EXPIRED_PROOF' },
            };
        }
        const account = await (0, trusted_boundary_1.loadAccount)(caller.uid);
        if (!account?.platformAdmin) {
            return {
                outcome: 'FAILED',
                error: { code: 'INVALID_OR_EXPIRED_PROOF' },
            };
        }
        const signInBucket = (0, trusted_boundary_1.bucketKey)('signin', caller.uid);
        const cooldown = await (0, trusted_boundary_1.rateLimitRetryAfter)(signInBucket);
        if (cooldown !== null) {
            return {
                outcome: 'FAILED',
                error: { code: 'RATE_LIMITED', retryAfterSeconds: cooldown },
            };
        }
        const now = (0, trusted_boundary_1.nowIso)();
        const state = (0, trusted_boundary_1.effectiveSessionState)(session, now);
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
        if ((0, trusted_boundary_1.hasTotpSecondFactor)(caller) && account.totpStatus === 'ENROLLED') {
            const actor = (0, trusted_boundary_1.globalAdminActor)(caller.uid, account.email);
            await (0, trusted_boundary_1.db)().runTransaction(async (tx) => {
                const ref = (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id);
                const snapshot = await tx.get(ref);
                if (!snapshot.exists || snapshot.data()?.state !== 'MFA_PENDING') {
                    throw new trusted_boundary_1.DomainFailure('INVALID_OR_EXPIRED_PROOF');
                }
                tx.update(ref, {
                    state: 'ACTIVE',
                    actor,
                    activeWorkspaceId: null,
                    expiresAt: (0, trusted_boundary_1.addMs)(session.authenticatedAt, domain_1.AUTH_SESSION_MAX_AGE_MS),
                    mfaChallengeExpiresAt: null,
                    lastActivityAt: now,
                    totpFailedAttempts: 0,
                    updatedAt: now,
                });
            });
            const updated = {
                ...session,
                state: 'ACTIVE',
                actor,
                activeWorkspaceId: null,
                expiresAt: (0, trusted_boundary_1.addMs)(session.authenticatedAt, domain_1.AUTH_SESSION_MAX_AGE_MS),
                mfaChallengeExpiresAt: null,
                lastActivityAt: now,
                totpFailedAttempts: 0,
                updatedAt: now,
            };
            return {
                outcome: 'AUTHENTICATED',
                session: (0, trusted_boundary_1.sessionToDomainState)(updated, actor, now),
            };
        }
        // Token carries no TOTP second factor (or account unenrolled):
        // count the failed attempt on the pending session.
        let attempts = session.totpFailedAttempts;
        await (0, trusted_boundary_1.db)().runTransaction(async (tx) => {
            const ref = (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id);
            const snapshot = await tx.get(ref);
            const current = typeof snapshot.data()?.totpFailedAttempts === 'number'
                ? snapshot.data().totpFailedAttempts
                : session.totpFailedAttempts;
            attempts = current + 1;
            if (attempts >= 5) {
                tx.update(ref, {
                    state: 'REVOKED',
                    revokedAt: now,
                    totpFailedAttempts: attempts,
                    updatedAt: now,
                });
            }
            else {
                tx.update(ref, { totpFailedAttempts: attempts, updatedAt: now });
            }
        });
        if (attempts >= 5) {
            const bucketRef = (0, trusted_boundary_1.db)().collection('authRateLimits').doc(signInBucket);
            const bucketSnap = await bucketRef.get();
            const episodes = typeof bucketSnap.data()?.episodes === 'number'
                ? bucketSnap.data().episodes
                : 0;
            const retryAfterSeconds = 60;
            await bucketRef.set({
                attempts: 0,
                windowStart: now,
                cooldownUntil: (0, trusted_boundary_1.addMs)(now, retryAfterSeconds * 1000),
                episodes: episodes + 1,
                updatedAt: now,
            }, { merge: true });
            return {
                outcome: 'FAILED',
                error: { code: 'RATE_LIMITED', retryAfterSeconds },
            };
        }
        return {
            outcome: 'FAILED',
            error: { code: 'INVALID_OR_EXPIRED_PROOF' },
        };
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure) {
            return { outcome: 'FAILED', error: credentialFailure(error) };
        }
        throw error;
    }
});
const UnlockPasswordInputSchema = zod_1.z
    .object({ sessionId: zod_1.z.string().trim().min(1) })
    .strict();
exports.unlockPassword = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(UnlockPasswordInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const session = await (0, trusted_boundary_1.loadSession)(input.sessionId);
        if (!session || session.uid !== caller.uid) {
            return { outcome: 'FAILED', error: { code: 'INVALID_CREDENTIALS' } };
        }
        const now = (0, trusted_boundary_1.nowIso)();
        const state = (0, trusted_boundary_1.effectiveSessionState)(session, now);
        if (state === 'EXPIRED') {
            return { outcome: 'FAILED', error: { code: 'SESSION_EXPIRED' } };
        }
        if (state === 'REVOKED') {
            return { outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } };
        }
        if (state !== 'LOCKED') {
            return { outcome: 'FAILED', error: { code: 'INVALID_CREDENTIALS' } };
        }
        const account = await (0, trusted_boundary_1.loadAccount)(caller.uid);
        if (!account || account.status !== 'ACTIVE') {
            await (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id).update({
                state: 'REVOKED',
                revokedAt: now,
                updatedAt: now,
            });
            return { outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } };
        }
        const lockedAtMs = Date.parse(session.lockedAt ?? session.lastActivityAt);
        const freshReauth = caller.authTimeMs > 0 && caller.authTimeMs >= lockedAtMs - 5000;
        if (!freshReauth) {
            let attempts = session.failedUnlockAttempts;
            await (0, trusted_boundary_1.db)().runTransaction(async (tx) => {
                const ref = (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id);
                const snapshot = await tx.get(ref);
                const current = typeof snapshot.data()?.failedUnlockAttempts === 'number'
                    ? snapshot.data().failedUnlockAttempts
                    : session.failedUnlockAttempts;
                attempts = current + 1;
                if (attempts >= 5) {
                    tx.update(ref, {
                        state: 'REVOKED',
                        revokedAt: now,
                        failedUnlockAttempts: attempts,
                        updatedAt: now,
                    });
                }
                else {
                    tx.update(ref, { failedUnlockAttempts: attempts, updatedAt: now });
                }
            });
            return { outcome: 'FAILED', error: { code: 'INVALID_CREDENTIALS' } };
        }
        const actor = await actorForSession(session);
        if (actor.scope === 'WORKSPACE') {
            const memberships = await (0, trusted_boundary_1.loadMembershipsForUser)(caller.uid);
            const membership = memberships.find((entry) => entry.workspaceId === actor.workspaceId);
            if (!membership || membership.status !== 'ACTIVE') {
                await (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id).update({
                    state: 'REVOKED',
                    revokedAt: now,
                    updatedAt: now,
                });
                return { outcome: 'FAILED', error: { code: 'SESSION_REVOKED' } };
            }
        }
        await (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id).update({
            state: 'ACTIVE',
            lockedAt: null,
            failedUnlockAttempts: 0,
            lastActivityAt: now,
            updatedAt: now,
        });
        const updated = {
            ...session,
            state: 'ACTIVE',
            lockedAt: null,
            failedUnlockAttempts: 0,
            lastActivityAt: now,
            updatedAt: now,
        };
        return {
            outcome: 'UNLOCKED',
            session: (0, trusted_boundary_1.sessionToDomainState)(updated, actor, now),
        };
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure) {
            return { outcome: 'FAILED', error: credentialFailure(error) };
        }
        throw error;
    }
});
exports.lockSession = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.LockSessionOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const session = await requireOwnedSession(caller, input.sessionId);
        const now = (0, trusted_boundary_1.nowIso)();
        const state = (0, trusted_boundary_1.effectiveSessionState)(session, now);
        if (state === 'LOCKED') {
            const actor = await actorForSession(session);
            return (0, trusted_boundary_1.succeeded)((0, trusted_boundary_1.sessionToDomainState)(session, actor, now));
        }
        if (state === 'EXPIRED')
            return (0, trusted_boundary_1.failed)('SESSION_EXPIRED');
        if (state === 'REVOKED')
            return (0, trusted_boundary_1.failed)('SESSION_REVOKED');
        if (state !== 'ACTIVE')
            return (0, trusted_boundary_1.failed)('UNAUTHENTICATED');
        const account = await (0, trusted_boundary_1.loadAccount)(caller.uid);
        if (!account || account.status !== 'ACTIVE') {
            return (0, trusted_boundary_1.failed)('SESSION_REVOKED');
        }
        const actor = await actorForSession(session);
        return (0, trusted_boundary_1.runIdempotent)('lockSession', input.idempotencyKey, async (tx) => {
            const ref = (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id);
            const snapshot = await tx.get(ref);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('UNAUTHENTICATED');
            tx.update(ref, { state: 'LOCKED', lockedAt: now, updatedAt: now });
            const updated = {
                ...session,
                state: 'LOCKED',
                lockedAt: now,
                updatedAt: now,
            };
            return (0, trusted_boundary_1.sessionToDomainState)(updated, actor, now);
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.refreshSession = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.RefreshSessionOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const session = await (0, trusted_boundary_1.loadSession)(input.sessionId);
        if (!session)
            return (0, trusted_boundary_1.failed)('UNAUTHENTICATED');
        if (session.uid !== caller.uid) {
            const resolution = await (0, trusted_boundary_1.resolveActor)(caller);
            if (resolution.context.actor.scope !== 'GLOBAL') {
                return (0, trusted_boundary_1.failed)('FORBIDDEN');
            }
        }
        const now = (0, trusted_boundary_1.nowIso)();
        const state = (0, trusted_boundary_1.effectiveSessionState)(session, now);
        if (state === 'EXPIRED')
            return (0, trusted_boundary_1.failed)('SESSION_EXPIRED');
        if (state === 'REVOKED')
            return (0, trusted_boundary_1.failed)('SESSION_REVOKED');
        if (state === 'UNAUTHENTICATED')
            return (0, trusted_boundary_1.failed)('UNAUTHENTICATED');
        const account = await (0, trusted_boundary_1.loadAccount)(session.uid);
        let actor = null;
        try {
            actor = await actorForSession(session);
        }
        catch {
            actor = null;
        }
        const membershipActive = !actor ||
            actor.scope === 'GLOBAL' ||
            (await (0, trusted_boundary_1.loadMembershipsForUser)(session.uid)).some((entry) => entry.workspaceId === actor.workspaceId && entry.status === 'ACTIVE');
        if (!account || account.status !== 'ACTIVE' || !membershipActive) {
            await (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id).update({
                state: 'REVOKED',
                revokedAt: now,
                updatedAt: now,
            });
            return (0, trusted_boundary_1.failed)('SESSION_REVOKED');
        }
        if (!actor)
            return (0, trusted_boundary_1.failed)('SESSION_REVOKED');
        if (state === 'MFA_PENDING') {
            return (0, trusted_boundary_1.succeeded)((0, trusted_boundary_1.sessionToDomainState)(session, actor, now));
        }
        return (0, trusted_boundary_1.runIdempotent)('refreshSession', input.idempotencyKey, async (tx) => {
            const ref = (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id);
            const snapshot = await tx.get(ref);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('UNAUTHENTICATED');
            const updated = {
                ...session,
                lastActivityAt: state === 'ACTIVE' ? now : session.lastActivityAt,
                updatedAt: now,
            };
            if (state === 'ACTIVE') {
                tx.update(ref, { lastActivityAt: now, updatedAt: now });
            }
            return (0, trusted_boundary_1.sessionToDomainState)(updated, actor, now);
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.signOut = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.SignOutOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const session = await (0, trusted_boundary_1.loadSession)(input.sessionId);
        if (!session)
            return (0, trusted_boundary_1.failed)('UNAUTHENTICATED');
        if (session.uid !== caller.uid) {
            const resolution = await (0, trusted_boundary_1.resolveActor)(caller);
            if (resolution.context.actor.scope !== 'GLOBAL') {
                return (0, trusted_boundary_1.failed)('FORBIDDEN');
            }
        }
        const now = (0, trusted_boundary_1.nowIso)();
        return (0, trusted_boundary_1.runIdempotent)('signOut', input.idempotencyKey, async (tx) => {
            const ref = (0, trusted_boundary_1.db)().collection('authSessions').doc(session.id);
            const snapshot = await tx.get(ref);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('UNAUTHENTICATED');
            const currentState = snapshot.data()?.state;
            if (currentState === 'ACTIVE' ||
                currentState === 'LOCKED' ||
                currentState === 'MFA_PENDING') {
                tx.update(ref, {
                    state: 'REVOKED',
                    signedOut: true,
                    revokedAt: now,
                    updatedAt: now,
                });
            }
            return { status: 'UNAUTHENTICATED' };
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.revokeSession = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.RevokeSessionOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const target = await (0, trusted_boundary_1.loadSession)(input.sessionId);
        if (!target)
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller);
        const memberships = await (0, trusted_boundary_1.loadMembershipsForUser)(target.uid);
        const targetMembership = resolution.context.actor.scope === 'WORKSPACE'
            ? (memberships.find((entry) => entry.workspaceId === resolution.context.actor.workspaceId) ?? null)
            : target.activeWorkspaceId
                ? (memberships.find((entry) => entry.workspaceId === target.activeWorkspaceId) ?? null)
                : null;
        const decision = (0, trusted_boundary_1.authorize)(resolution.context, 'REVOKE_SESSION', {
            targetUserId: target.uid,
            targetMembership,
        });
        const now = (0, trusted_boundary_1.nowIso)();
        return (0, trusted_boundary_1.runIdempotent)('revokeSession', input.idempotencyKey, async (tx) => {
            const ref = (0, trusted_boundary_1.db)().collection('authSessions').doc(target.id);
            const snapshot = await tx.get(ref);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('FORBIDDEN');
            const currentState = snapshot.data()?.state;
            const outcome = (0, trusted_boundary_1.checkExpectation)({
                currentStatus: currentState ?? 'REVOKED',
                currentUpdatedAt: null,
                expectedStatus: input.expectedStatus,
                appliedStatus: 'REVOKED',
                idempotencyKey: input.idempotencyKey,
            });
            if (outcome === 'PROCEED') {
                tx.update(ref, { state: 'REVOKED', revokedAt: now, updatedAt: now });
                if (decision.allowed && decision.auditRequired) {
                    (0, trusted_boundary_1.auditInTx)(tx, {
                        operation: 'SESSION_REVOKED',
                        actor: resolution.context.actor,
                        workspaceId: resolution.context.actor.scope === 'WORKSPACE'
                            ? resolution.context.actor.workspaceId
                            : target.activeWorkspaceId,
                        targetType: 'SESSION',
                        targetId: target.id,
                        serverTimestamp: now,
                    });
                }
            }
            return domain_1.RevokedSessionStateSchema.parse({
                status: 'REVOKED',
                id: target.id,
                userId: target.uid,
                email: target.email,
                authenticatedAt: target.authenticatedAt,
                expiresAt: target.expiresAt,
            });
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.readSession = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.ReadSessionOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const session = await (0, trusted_boundary_1.loadSession)(input.sessionId);
        if (!session)
            return (0, trusted_boundary_1.failed)('UNAUTHENTICATED');
        if (session.uid !== caller.uid) {
            const resolution = await (0, trusted_boundary_1.resolveActor)(caller);
            if (resolution.context.actor.scope !== 'GLOBAL') {
                return (0, trusted_boundary_1.failed)('FORBIDDEN');
            }
        }
        let actor = session.actor;
        try {
            actor = await actorForSession(session);
        }
        catch {
            actor = session.actor;
        }
        return (0, trusted_boundary_1.succeeded)((0, trusted_boundary_1.sessionToDomainState)(session, actor, (0, trusted_boundary_1.nowIso)()));
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
// ---------------------------------------------------------------------------
// Credential change and password reset (post-reauth / Admin SDK links)
// ---------------------------------------------------------------------------
const ChangePasswordInputSchema = zod_1.z
    .object({
    sessionId: zod_1.z.string().trim().min(1).optional(),
    idempotencyKey: zod_1.z.string().trim().min(1).max(128),
})
    .strict();
exports.changePassword = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(ChangePasswordInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller);
        const now = (0, trusted_boundary_1.nowIso)();
        const freshReauth = caller.authTimeMs > 0 &&
            caller.authTimeMs >= Date.parse(now) - 10 * 60 * 1000;
        if (!freshReauth)
            return (0, trusted_boundary_1.failed)('INVALID_OR_EXPIRED_PROOF');
        const accountRef = (0, trusted_boundary_1.db)().collection('accounts').doc(caller.uid);
        const result = await (0, trusted_boundary_1.runIdempotent)('changePassword', input.idempotencyKey, async (tx) => {
            const snapshot = await tx.get(accountRef);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('SESSION_REVOKED');
            const data = snapshot.data();
            const passwordSetAt = typeof data['passwordSetAt'] === 'string'
                ? data['passwordSetAt']
                : now;
            tx.update(accountRef, {
                passwordSetAt,
                passwordChangedAt: now,
                authVersion: (typeof data['authVersion'] === 'number'
                    ? data['authVersion']
                    : 0) + 1,
                updatedAt: now,
            });
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'PASSWORD_CHANGED',
                actor: resolution.context.actor,
                workspaceId: resolution.context.actor.scope === 'WORKSPACE'
                    ? resolution.context.actor.workspaceId
                    : null,
                targetType: 'ACCOUNT',
                targetId: caller.uid,
                serverTimestamp: now,
            });
            return domain_1.PasswordCredentialMetadataSchema.parse({
                userId: caller.uid,
                passwordSetAt,
                passwordChangedAt: now,
                failedAttempts: 0,
                cooldownUntil: null,
                updatedAt: now,
            });
        });
        if (result.outcome === 'SUCCEEDED') {
            await (0, trusted_boundary_1.auth)()
                .revokeRefreshTokens(caller.uid)
                .catch(() => undefined);
            await revokeUserSessions(caller.uid, input.sessionId);
        }
        return result;
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.requestPasswordReset = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.PasswordResetRequestInputSchema, request.data);
        const allowed = await (0, trusted_boundary_1.recordWindowedAttempt)((0, trusted_boundary_1.bucketKey)('password-reset', input.email), 3, 15 * 60 * 1000);
        if (allowed) {
            const found = await (0, trusted_boundary_1.loadAccountByEmail)(input.email);
            if (found) {
                await (0, trusted_boundary_1.auth)()
                    .generatePasswordResetLink(input.email)
                    .catch(() => undefined);
                await (0, trusted_boundary_1.recordAudit)({
                    operation: 'PASSWORD_RESET_INITIATED',
                    actor: null,
                    workspaceId: null,
                    targetType: 'ACCOUNT',
                    targetId: found.uid,
                });
            }
        }
        return (0, trusted_boundary_1.succeeded)(domain_1.AcceptedOperationSchema.parse({ accepted: true }));
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.initiateAdminPasswordReset = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.InitiateAdminPasswordResetOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller);
        (0, trusted_boundary_1.authorize)(resolution.context, 'INITIATE_PASSWORD_RESET');
        const target = await (0, trusted_boundary_1.loadAccount)(input.targetUserId);
        if (!target)
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        const now = (0, trusted_boundary_1.nowIso)();
        const result = await (0, trusted_boundary_1.runIdempotent)('initiateAdminPasswordReset', input.idempotencyKey, async (tx) => {
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'PASSWORD_RESET_INITIATED',
                actor: resolution.context.actor,
                workspaceId: resolution.context.actor.scope === 'WORKSPACE'
                    ? resolution.context.actor.workspaceId
                    : null,
                targetType: 'ACCOUNT',
                targetId: input.targetUserId,
                serverTimestamp: now,
            });
            return domain_1.AcceptedOperationSchema.parse({ accepted: true });
        });
        if (result.outcome === 'SUCCEEDED' && target.email) {
            await (0, trusted_boundary_1.auth)()
                .generatePasswordResetLink(target.email)
                .catch(() => undefined);
        }
        return result;
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
function canManageInvitation(actor, invitation) {
    if (actor.scope === 'GLOBAL')
        return true;
    return (actor.workspaceRole === 'OWNER' &&
        actor.workspaceId === invitation.workspaceId &&
        invitation.invitedByUserId === actor.userId);
}
exports.issueInvitation = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.IssueInvitationOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const workspaceSnap = await (0, trusted_boundary_1.db)()
            .doc(`workspaces/${input.workspaceId}`)
            .get();
        if (!workspaceSnap.exists)
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        const onboarding = workspaceSnap.data()?.onboardingStatus;
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller, input.workspaceId);
        const { actor } = resolution.context;
        if (input.purpose === 'WORKSPACE_MEMBER' && onboarding === 'PENDING') {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        if (input.purpose === 'INITIAL_WORKSPACE_OWNER' &&
            onboarding !== 'PENDING') {
            return (0, trusted_boundary_1.failed)('CONFLICT');
        }
        if (input.purpose === 'INITIAL_WORKSPACE_OWNER' &&
            actor.scope !== 'GLOBAL') {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        (0, trusted_boundary_1.authorize)(resolution.context, 'INVITE_WORKSPACE_MEMBER', {
            targetWorkspaceId: input.workspaceId,
        });
        const now = (0, trusted_boundary_1.nowIso)();
        const existingAccount = await (0, trusted_boundary_1.loadAccountByEmail)(input.email);
        if (existingAccount && existingAccount.account.status === 'ACTIVE') {
            return (0, trusted_boundary_1.failed)('CONFLICT');
        }
        const pending = await (0, trusted_boundary_1.db)()
            .collection('invitations')
            .where('email', '==', input.email)
            .where('workspaceId', '==', input.workspaceId)
            .where('status', '==', 'PENDING')
            .get();
        for (const doc of pending.docs) {
            const invitation = toPublicInvitation(doc.id, doc.data());
            if ((0, trusted_boundary_1.isInvitationExpired)(invitation, now)) {
                await markExpiredInvitation(doc.ref, invitation, now);
            }
            else {
                return (0, trusted_boundary_1.failed)('CONFLICT');
            }
        }
        const token = (0, node_crypto_1.randomBytes)(32).toString('hex');
        return (0, trusted_boundary_1.runIdempotent)('issueInvitation', input.idempotencyKey, async (tx) => {
            const ref = (0, trusted_boundary_1.db)().collection('invitations').doc();
            const invitation = domain_1.AuthInvitationSchema.parse({
                id: ref.id,
                email: input.email,
                workspaceId: input.workspaceId,
                purpose: input.purpose,
                invitedRole: input.invitedRole,
                invitedByUserId: actor.userId,
                status: 'PENDING',
                issuedAt: now,
                expiresAt: (0, trusted_boundary_1.addMs)(now, domain_1.AUTH_INVITATION_TTL_MS),
                consumedAt: null,
                revokedAt: null,
                updatedAt: now,
            });
            tx.set(ref, { ...invitation, tokenHash: sha256Hex(token) });
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'INVITATION_ISSUED',
                actor,
                workspaceId: input.workspaceId,
                targetType: 'INVITATION',
                targetId: invitation.id,
                serverTimestamp: now,
            });
            return { invitation, invitationToken: token };
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.revokeInvitation = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.RevokeInvitationOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const loaded = await loadInvitation(input.invitationId);
        if (!loaded)
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller, loaded.invitation.workspaceId);
        if (!canManageInvitation(resolution.context.actor, loaded.invitation)) {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        const now = (0, trusted_boundary_1.nowIso)();
        if (loaded.invitation.status === 'PENDING' &&
            (0, trusted_boundary_1.isInvitationExpired)(loaded.invitation, now)) {
            await markExpiredInvitation(loaded.ref, loaded.invitation, now);
            loaded.invitation.status = 'EXPIRED';
        }
        return (0, trusted_boundary_1.runIdempotent)('revokeInvitation', input.idempotencyKey, async (tx) => {
            const snapshot = await tx.get(loaded.ref);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('FORBIDDEN');
            const current = toPublicInvitation(snapshot.id, snapshot.data());
            const outcome = (0, trusted_boundary_1.checkExpectation)({
                currentStatus: current.status,
                currentUpdatedAt: current.updatedAt,
                expectedStatus: input.expectedStatus,
                expectedUpdatedAt: input.expectedUpdatedAt,
                appliedStatus: 'REVOKED',
                idempotencyKey: input.idempotencyKey,
            });
            if (outcome === 'ALREADY_APPLIED')
                return current;
            tx.update(loaded.ref, {
                status: 'REVOKED',
                revokedAt: now,
                updatedAt: now,
            });
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'INVITATION_REVOKED',
                actor: resolution.context.actor,
                workspaceId: current.workspaceId,
                targetType: 'INVITATION',
                targetId: current.id,
                serverTimestamp: now,
            });
            return domain_1.AuthInvitationSchema.parse({
                ...current,
                status: 'REVOKED',
                revokedAt: now,
                updatedAt: now,
            });
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.reissueInvitation = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.ReissueInvitationOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const loaded = await loadInvitation(input.invitationId);
        if (!loaded)
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller, loaded.invitation.workspaceId);
        if (!canManageInvitation(resolution.context.actor, loaded.invitation)) {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        const now = (0, trusted_boundary_1.nowIso)();
        let previous = loaded.invitation;
        if (previous.status === 'PENDING' && (0, trusted_boundary_1.isInvitationExpired)(previous, now)) {
            await markExpiredInvitation(loaded.ref, previous, now);
            previous = { ...previous, status: 'EXPIRED', updatedAt: now };
        }
        const outcome = (0, trusted_boundary_1.checkExpectation)({
            currentStatus: previous.status,
            currentUpdatedAt: previous.updatedAt,
            expectedStatus: input.expectedStatus,
            expectedUpdatedAt: input.expectedUpdatedAt,
            appliedStatus: 'REVOKED',
            idempotencyKey: input.idempotencyKey,
        });
        if (outcome === 'ALREADY_APPLIED' ||
            (previous.status !== 'PENDING' && previous.status !== 'EXPIRED')) {
            return (0, trusted_boundary_1.failed)('CONFLICT');
        }
        const reissueBucket = (0, trusted_boundary_1.bucketKey)('invitation-reissue', previous.email);
        const allowed = await (0, trusted_boundary_1.recordWindowedAttempt)(reissueBucket, 5, 24 * 60 * 60 * 1000);
        if (!allowed) {
            const bucketSnap = await (0, trusted_boundary_1.db)()
                .collection('authRateLimits')
                .doc(reissueBucket)
                .get();
            const windowStart = bucketSnap.data()?.windowStart;
            const retryAfterSeconds = typeof windowStart === 'string'
                ? Math.max(0, Math.ceil((Date.parse(windowStart) +
                    24 * 60 * 60 * 1000 -
                    Date.parse(now)) /
                    1000))
                : 3600;
            return (0, trusted_boundary_1.failed)('RATE_LIMITED', retryAfterSeconds);
        }
        const token = (0, node_crypto_1.randomBytes)(32).toString('hex');
        const wasPending = previous.status === 'PENDING';
        return (0, trusted_boundary_1.runIdempotent)('reissueInvitation', input.idempotencyKey, async (tx) => {
            const snapshot = await tx.get(loaded.ref);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('FORBIDDEN');
            if (wasPending) {
                tx.update(loaded.ref, {
                    status: 'REVOKED',
                    revokedAt: now,
                    updatedAt: now,
                });
                (0, trusted_boundary_1.auditInTx)(tx, {
                    operation: 'INVITATION_REVOKED',
                    actor: resolution.context.actor,
                    workspaceId: previous.workspaceId,
                    targetType: 'INVITATION',
                    targetId: previous.id,
                    serverTimestamp: now,
                });
            }
            const ref = (0, trusted_boundary_1.db)().collection('invitations').doc();
            const replacement = domain_1.AuthInvitationSchema.parse({
                id: ref.id,
                email: previous.email,
                workspaceId: previous.workspaceId,
                purpose: previous.purpose,
                invitedRole: previous.invitedRole,
                invitedByUserId: resolution.context.actor.userId,
                status: 'PENDING',
                issuedAt: now,
                expiresAt: (0, trusted_boundary_1.addMs)(now, domain_1.AUTH_INVITATION_TTL_MS),
                consumedAt: null,
                revokedAt: null,
                updatedAt: now,
            });
            tx.set(ref, { ...replacement, tokenHash: sha256Hex(token) });
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'INVITATION_REISSUED',
                actor: resolution.context.actor,
                workspaceId: replacement.workspaceId,
                targetType: 'INVITATION',
                targetId: replacement.id,
                metadata: { supersedesInvitationId: previous.id },
                serverTimestamp: now,
            });
            return { invitation: replacement, invitationToken: token };
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.consumeInvitation = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.ConsumeInvitationOperationInputSchema, request.data);
        const idempotencyRef = (0, trusted_boundary_1.db)()
            .collection('authIdempotency')
            .doc((0, trusted_boundary_1.bucketKey)('consumeInvitation', input.idempotencyKey));
        const stored = await idempotencyRef.get();
        if (stored.exists) {
            return stored.data()?.result;
        }
        const now = (0, trusted_boundary_1.nowIso)();
        const tokenHash = sha256Hex(input.invitationToken);
        const found = await (0, trusted_boundary_1.db)()
            .collection('invitations')
            .where('tokenHash', '==', tokenHash)
            .limit(1)
            .get();
        const doc = found.docs[0];
        if (!doc)
            return (0, trusted_boundary_1.failed)('INVALID_OR_EXPIRED_PROOF');
        let invitation = toPublicInvitation(doc.id, doc.data());
        if (invitation.status === 'PENDING' &&
            (0, trusted_boundary_1.isInvitationExpired)(invitation, now)) {
            await markExpiredInvitation(doc.ref, invitation, now);
            return (0, trusted_boundary_1.failed)('INVALID_OR_EXPIRED_PROOF');
        }
        if (invitation.status !== 'PENDING' || invitation.email !== input.email) {
            return (0, trusted_boundary_1.failed)('INVALID_OR_EXPIRED_PROOF');
        }
        const workspaceRef = (0, trusted_boundary_1.db)().doc(`workspaces/${invitation.workspaceId}`);
        const workspaceSnap = await workspaceRef.get();
        if (!workspaceSnap.exists) {
            return (0, trusted_boundary_1.failed)('INVALID_OR_EXPIRED_PROOF');
        }
        if (invitation.purpose === 'WORKSPACE_MEMBER' &&
            workspaceSnap.data()?.onboardingStatus !== 'ACTIVE') {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        const existingAccount = await (0, trusted_boundary_1.loadAccountByEmail)(input.email);
        if (existingAccount &&
            existingAccount.account.status !== 'PENDING_ACTIVATION') {
            return (0, trusted_boundary_1.failed)('INVALID_OR_EXPIRED_PROOF');
        }
        // Claim the invitation transactionally before creating the Auth user.
        const claimed = await (0, trusted_boundary_1.db)().runTransaction(async (tx) => {
            const snapshot = await tx.get(doc.ref);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('INVALID_OR_EXPIRED_PROOF');
            const current = toPublicInvitation(snapshot.id, snapshot.data());
            if (current.status !== 'PENDING' || current.email !== input.email) {
                throw new trusted_boundary_1.DomainFailure('INVALID_OR_EXPIRED_PROOF');
            }
            if ((0, trusted_boundary_1.isInvitationExpired)(current, now)) {
                throw new trusted_boundary_1.DomainFailure('INVALID_OR_EXPIRED_PROOF');
            }
            invitation = current;
            tx.update(doc.ref, {
                status: 'CONSUMED',
                consumedAt: now,
                updatedAt: now,
            });
            return true;
        });
        if (!claimed)
            return (0, trusted_boundary_1.failed)('INVALID_OR_EXPIRED_PROOF');
        let uid;
        try {
            const created = await (0, trusted_boundary_1.auth)().createUser({
                email: input.email,
                password: input.password,
                emailVerified: true,
            });
            uid = created.uid;
        }
        catch {
            const existing = await (0, trusted_boundary_1.auth)().getUserByEmail(input.email);
            await (0, trusted_boundary_1.auth)().updateUser(existing.uid, {
                password: input.password,
                emailVerified: true,
            });
            uid = existing.uid;
        }
        const membership = domain_1.WorkspaceMembershipSchema.parse({
            id: uid,
            userId: uid,
            workspaceId: invitation.workspaceId,
            role: invitation.invitedRole,
            status: 'ACTIVE',
            joinedAt: now,
            createdAt: now,
            updatedAt: now,
        });
        const actor = {
            scope: 'WORKSPACE',
            userId: uid,
            email: input.email,
            workspaceId: invitation.workspaceId,
            workspaceRole: membership.role,
        };
        const sessionRef = (0, trusted_boundary_1.db)().collection('authSessions').doc();
        const session = {
            id: sessionRef.id,
            uid,
            email: input.email,
            state: 'ACTIVE',
            actor,
            activeWorkspaceId: invitation.workspaceId,
            authenticatedAt: now,
            expiresAt: (0, trusted_boundary_1.addMs)(now, domain_1.AUTH_SESSION_MAX_AGE_MS),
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
        const domainState = (0, trusted_boundary_1.sessionToDomainState)(session, actor, now);
        const result = {
            outcome: 'SUCCEEDED',
            value: domainState,
        };
        const accountRef = (0, trusted_boundary_1.db)().collection('accounts').doc(uid);
        const membershipRef = workspaceRef.collection('members').doc(uid);
        const activateWorkspace = invitation.purpose === 'INITIAL_WORKSPACE_OWNER' &&
            workspaceSnap.data()?.onboardingStatus === 'PENDING';
        await (0, trusted_boundary_1.db)().runTransaction(async (tx) => {
            const accountSnap = await tx.get(accountRef);
            const createdAt = typeof accountSnap.data()?.createdAt === 'string'
                ? accountSnap.data().createdAt
                : now;
            tx.set(accountRef, {
                email: input.email,
                status: 'ACTIVE',
                platformAdmin: accountSnap.data()?.platformAdmin === true,
                totpStatus: typeof accountSnap.data()?.totpStatus === 'string'
                    ? accountSnap.data().totpStatus
                    : 'NOT_ENROLLED',
                totpEnrolledAt: accountSnap.data()?.totpEnrolledAt ?? null,
                passwordSetAt: accountSnap.data()?.passwordSetAt ?? now,
                passwordChangedAt: accountSnap.data()?.passwordChangedAt ?? null,
                authVersion: typeof accountSnap.data()?.authVersion === 'number'
                    ? accountSnap.data().authVersion
                    : 0,
                createdAt,
                updatedAt: now,
            });
            tx.set(membershipRef, { ...membership });
            if (activateWorkspace) {
                tx.update(workspaceRef, { onboardingStatus: 'ACTIVE', updatedAt: now });
            }
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'INVITATION_CONSUMED',
                actor,
                workspaceId: invitation.workspaceId,
                targetType: 'INVITATION',
                targetId: invitation.id,
                serverTimestamp: now,
            });
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'ACCOUNT_ACTIVATED',
                actor,
                workspaceId: invitation.workspaceId,
                targetType: 'ACCOUNT',
                targetId: uid,
                serverTimestamp: now,
            });
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'MEMBERSHIP_ACTIVATED',
                actor,
                workspaceId: invitation.workspaceId,
                targetType: 'MEMBERSHIP',
                targetId: membership.id,
                serverTimestamp: now,
            });
            if (activateWorkspace) {
                (0, trusted_boundary_1.auditInTx)(tx, {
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
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
// ---------------------------------------------------------------------------
// Membership, transfer, recovery, and account revocation
// ---------------------------------------------------------------------------
async function findMembershipDoc(membershipId) {
    const byField = await (0, trusted_boundary_1.db)()
        .collectionGroup('members')
        .where('id', '==', membershipId)
        .limit(1)
        .get();
    const found = byField.docs[0];
    if (found) {
        return {
            ref: found.ref,
            membership: (0, trusted_boundary_1.toMembership)(found.id, found.ref.parent.parent?.id ?? '', found.data()),
        };
    }
    const scan = await (0, trusted_boundary_1.db)().collectionGroup('members').limit(100).get();
    const match = scan.docs.find((doc) => doc.id === membershipId);
    if (!match)
        return null;
    return {
        ref: match.ref,
        membership: (0, trusted_boundary_1.toMembership)(match.id, match.ref.parent.parent?.id ?? '', match.data()),
    };
}
exports.suspendMembership = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.SuspendMembershipOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        return await applyMembershipTransition(caller, input, 'SUSPEND');
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.revokeMembership = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.RevokeMembershipOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        return await applyMembershipTransition(caller, input, 'REVOKE');
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
async function applyMembershipTransition(caller, input, mode) {
    const operationName = mode === 'SUSPEND' ? 'suspendMembership' : 'revokeMembership';
    const located = await findMembershipDoc(input.membershipId);
    if (!located)
        return (0, trusted_boundary_1.failed)('FORBIDDEN');
    const resolution = await (0, trusted_boundary_1.resolveActor)(caller, located.membership.workspaceId);
    const workspaceSnap = await (0, trusted_boundary_1.db)()
        .doc(`workspaces/${located.membership.workspaceId}`)
        .get();
    if (workspaceSnap.data()?.onboardingStatus === 'PENDING') {
        return (0, trusted_boundary_1.failed)('FORBIDDEN');
    }
    (0, trusted_boundary_1.authorize)(resolution.context, mode === 'SUSPEND' ? 'SUSPEND_WORKSPACE_MEMBER' : 'REVOKE_WORKSPACE_MEMBER', {
        targetWorkspaceId: located.membership.workspaceId,
        targetMembership: located.membership,
        activeOwnerCount: await activeOwnerCount(located.membership.workspaceId),
    });
    const appliedStatus = mode === 'SUSPEND' ? 'SUSPENDED' : 'REVOKED';
    const now = (0, trusted_boundary_1.nowIso)();
    const result = await (0, trusted_boundary_1.runIdempotent)(operationName, input.idempotencyKey, async (tx) => {
        const snapshot = await tx.get(located.ref);
        if (!snapshot.exists)
            throw new trusted_boundary_1.DomainFailure('FORBIDDEN');
        const current = (0, trusted_boundary_1.toMembership)(snapshot.id, located.membership.workspaceId, snapshot.data());
        const outcome = (0, trusted_boundary_1.checkExpectation)({
            currentStatus: current.status,
            currentUpdatedAt: current.updatedAt,
            expectedStatus: input.expectedStatus,
            expectedUpdatedAt: input.expectedUpdatedAt,
            appliedStatus,
            idempotencyKey: input.idempotencyKey,
        });
        if (outcome === 'ALREADY_APPLIED')
            return current;
        tx.update(located.ref, { status: appliedStatus, updatedAt: now });
        (0, trusted_boundary_1.auditInTx)(tx, {
            operation: mode === 'SUSPEND' ? 'MEMBERSHIP_SUSPENDED' : 'MEMBERSHIP_REVOKED',
            actor: resolution.context.actor,
            workspaceId: current.workspaceId,
            targetType: 'MEMBERSHIP',
            targetId: current.id,
            serverTimestamp: now,
        });
        return domain_1.WorkspaceMembershipSchema.parse({
            ...current,
            status: appliedStatus,
            updatedAt: now,
        });
    });
    if (result.outcome === 'SUCCEEDED') {
        await revokeUserSessions(located.membership.userId);
    }
    return result;
}
exports.transferWorkspaceAccess = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.TransferWorkspaceAccessOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const workspaceRef = (0, trusted_boundary_1.db)().doc(`workspaces/${input.workspaceId}`);
        const workspaceSnap = await workspaceRef.get();
        if (!workspaceSnap.exists)
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller, input.workspaceId);
        if (workspaceSnap.data()?.onboardingStatus === 'PENDING') {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        const targetAccount = await (0, trusted_boundary_1.loadAccount)(input.toUserId);
        if (!targetAccount || targetAccount.status !== 'ACTIVE') {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        (0, trusted_boundary_1.authorize)(resolution.context, 'TRANSFER_WORKSPACE_ACCESS', {
            targetWorkspaceId: input.workspaceId,
            targetUserId: input.toUserId,
            targetRole: input.role,
            workspaceTransfersAllowed: workspaceSnap.data()?.transfersAllowed === true,
        });
        const now = (0, trusted_boundary_1.nowIso)();
        return (0, trusted_boundary_1.runIdempotent)('transferWorkspaceAccess', input.idempotencyKey, async (tx) => {
            const membershipRef = workspaceRef
                .collection('members')
                .doc(input.toUserId);
            const snapshot = await tx.get(membershipRef);
            const existing = snapshot.exists
                ? (0, trusted_boundary_1.toMembership)(snapshot.id, input.workspaceId, snapshot.data())
                : null;
            if (input.expectedStatus !== undefined) {
                if (!existing)
                    throw new trusted_boundary_1.DomainFailure('CONFLICT');
                const outcome = (0, domain_1.evaluateStateExpectation)({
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
                    throw new trusted_boundary_1.DomainFailure('CONFLICT');
                if (outcome.outcome === 'ALREADY_APPLIED' &&
                    (input.expectedStatus !== existing.status ||
                        (input.expectedUpdatedAt !== undefined &&
                            input.expectedUpdatedAt !== existing.updatedAt))) {
                    throw new trusted_boundary_1.DomainFailure('CONFLICT');
                }
            }
            else if (input.expectedUpdatedAt !== undefined &&
                existing &&
                input.expectedUpdatedAt !== existing.updatedAt) {
                throw new trusted_boundary_1.DomainFailure('CONFLICT');
            }
            const created = !existing;
            const membership = domain_1.WorkspaceMembershipSchema.parse({
                id: existing?.id ?? input.toUserId,
                userId: input.toUserId,
                workspaceId: input.workspaceId,
                role: input.role,
                status: 'ACTIVE',
                joinedAt: existing?.joinedAt ?? now,
                createdAt: existing?.createdAt ?? now,
                updatedAt: now,
            });
            tx.set(membershipRef, { ...membership });
            if (created) {
                (0, trusted_boundary_1.auditInTx)(tx, {
                    operation: 'MEMBERSHIP_CREATED',
                    actor: resolution.context.actor,
                    workspaceId: input.workspaceId,
                    targetType: 'MEMBERSHIP',
                    targetId: membership.id,
                    serverTimestamp: now,
                });
            }
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'WORKSPACE_ACCESS_TRANSFERRED',
                actor: resolution.context.actor,
                workspaceId: input.workspaceId,
                targetType: 'MEMBERSHIP',
                targetId: membership.id,
                metadata: { toUserId: input.toUserId, role: input.role },
                serverTimestamp: now,
            });
            return membership;
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.updateWorkspaceTransferPermission = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.UpdateWorkspaceTransferPermissionOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const workspaceRef = (0, trusted_boundary_1.db)().doc(`workspaces/${input.workspaceId}`);
        const workspaceSnap = await workspaceRef.get();
        if (!workspaceSnap.exists)
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller, input.workspaceId);
        if (workspaceSnap.data()?.onboardingStatus === 'PENDING') {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        (0, trusted_boundary_1.authorize)(resolution.context, 'UPDATE_TRANSFER_PERMISSION', {
            targetWorkspaceId: input.workspaceId,
        });
        const now = (0, trusted_boundary_1.nowIso)();
        return (0, trusted_boundary_1.runIdempotent)('updateWorkspaceTransferPermission', input.idempotencyKey, async (tx) => {
            const snapshot = await tx.get(workspaceRef);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('FORBIDDEN');
            tx.update(workspaceRef, {
                transfersAllowed: input.transfersAllowed,
                updatedAt: now,
            });
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'WORKSPACE_TRANSFER_PERMISSION_UPDATED',
                actor: resolution.context.actor,
                workspaceId: input.workspaceId,
                targetType: 'WORKSPACE',
                targetId: input.workspaceId,
                metadata: { transfersAllowed: input.transfersAllowed },
                serverTimestamp: now,
            });
            return domain_1.AcceptedOperationSchema.parse({ accepted: true });
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.performAdminSupportRecovery = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.RecoverAdminSupportOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller);
        (0, trusted_boundary_1.authorize)(resolution.context, 'ADMIN_SUPPORT_RECOVERY', {
            targetUserId: input.targetAdminUserId,
            approverUserId: input.approverUserId,
        });
        const target = await (0, trusted_boundary_1.loadAccount)(input.targetAdminUserId);
        const approver = await (0, trusted_boundary_1.loadAccount)(input.approverUserId);
        if (!target?.platformAdmin ||
            !approver?.platformAdmin ||
            approver.status !== 'ACTIVE') {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        const now = (0, trusted_boundary_1.nowIso)();
        const reinstated = target.status !== 'ACTIVE';
        return (0, trusted_boundary_1.runIdempotent)('performAdminSupportRecovery', input.idempotencyKey, async (tx) => {
            const targetRef = (0, trusted_boundary_1.db)()
                .collection('accounts')
                .doc(input.targetAdminUserId);
            const snapshot = await tx.get(targetRef);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('FORBIDDEN');
            if (reinstated) {
                tx.update(targetRef, { status: 'ACTIVE', updatedAt: now });
            }
            (0, trusted_boundary_1.auditInTx)(tx, {
                operation: 'ADMIN_SUPPORT_RECOVERY_COMPLETED',
                actor: resolution.context.actor,
                workspaceId: null,
                targetType: 'ACCOUNT',
                targetId: input.targetAdminUserId,
                metadata: { approverUserId: input.approverUserId },
                serverTimestamp: now,
            });
            if (reinstated) {
                (0, trusted_boundary_1.auditInTx)(tx, {
                    operation: 'ACCOUNT_REINSTATED',
                    actor: resolution.context.actor,
                    workspaceId: null,
                    targetType: 'ACCOUNT',
                    targetId: input.targetAdminUserId,
                    serverTimestamp: now,
                });
            }
            return domain_1.AcceptedOperationSchema.parse({ accepted: true });
        });
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.revokeAccountAccess = (0, https_1.onCall)(async (request) => {
    try {
        const input = (0, trusted_boundary_1.parseCallableInput)(domain_1.RevokeAccountAccessOperationInputSchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        const resolution = await (0, trusted_boundary_1.resolveActor)(caller);
        (0, trusted_boundary_1.authorize)(resolution.context, 'REVOKE_ACCOUNT_ACCESS');
        const target = await (0, trusted_boundary_1.loadAccount)(input.userId);
        if (!target || target.status === 'DELETED') {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        if (input.userId === caller.uid) {
            return (0, trusted_boundary_1.failed)('FORBIDDEN');
        }
        const now = (0, trusted_boundary_1.nowIso)();
        const alreadyRevoked = target.status === 'REVOKED';
        const result = await (0, trusted_boundary_1.runIdempotent)('revokeAccountAccess', input.idempotencyKey, async (tx) => {
            const targetRef = (0, trusted_boundary_1.db)().collection('accounts').doc(input.userId);
            const snapshot = await tx.get(targetRef);
            if (!snapshot.exists)
                throw new trusted_boundary_1.DomainFailure('FORBIDDEN');
            if (!alreadyRevoked) {
                tx.update(targetRef, { status: 'REVOKED', updatedAt: now });
                (0, trusted_boundary_1.auditInTx)(tx, {
                    operation: 'ACCOUNT_REVOKED',
                    actor: resolution.context.actor,
                    workspaceId: null,
                    targetType: 'ACCOUNT',
                    targetId: input.userId,
                    serverTimestamp: now,
                });
            }
            return domain_1.AcceptedOperationSchema.parse({ accepted: true });
        });
        if (result.outcome === 'SUCCEEDED') {
            await (0, trusted_boundary_1.auth)()
                .revokeRefreshTokens(input.userId)
                .catch(() => undefined);
            await revokeUserSessions(input.userId);
        }
        return result;
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
// ---------------------------------------------------------------------------
// Tenant-safe queries (authorizeAuthTenantQuery before any read)
// ---------------------------------------------------------------------------
async function resolveQueryActor(caller, workspaceId) {
    const resolution = await (0, trusted_boundary_1.resolveActor)(caller, workspaceId);
    (0, trusted_boundary_1.authorizeTenantQuery)(resolution.context, workspaceId);
    if (resolution.context.actor.scope === 'WORKSPACE') {
        const workspaceSnap = await (0, trusted_boundary_1.db)()
            .doc(`workspaces/${resolution.context.actor.workspaceId}`)
            .get();
        if (workspaceSnap.data()?.onboardingStatus === 'PENDING') {
            throw new trusted_boundary_1.DomainFailure('FORBIDDEN');
        }
    }
    return resolution;
}
exports.listWorkspaceMemberships = (0, https_1.onCall)(async (request) => {
    try {
        const query = (0, trusted_boundary_1.parseCallableInput)(domain_1.WorkspaceMembershipQuerySchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        await resolveQueryActor(caller, query.workspaceId);
        let docs;
        if (query.workspaceId !== null) {
            docs = (await (0, trusted_boundary_1.db)().collection(`workspaces/${query.workspaceId}/members`).get()).docs;
        }
        else {
            docs = (await (0, trusted_boundary_1.db)().collectionGroup('members').get()).docs;
        }
        const filtered = docs
            .map((doc) => (0, trusted_boundary_1.toMembership)(doc.id, doc.ref.parent.parent?.id ?? query.workspaceId ?? '', doc.data()))
            .filter((membership) => (query.status === undefined || membership.status === query.status) &&
            (query.role === undefined || membership.role === query.role) &&
            (query.userId === undefined || membership.userId === query.userId))
            .sort((a, b) => a.createdAt === b.createdAt
            ? a.id.localeCompare(b.id)
            : a.createdAt.localeCompare(b.createdAt));
        return (0, trusted_boundary_1.succeeded)(paginateItems(filtered, query.cursor, query.limit));
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.listInvitations = (0, https_1.onCall)(async (request) => {
    try {
        const query = (0, trusted_boundary_1.parseCallableInput)(domain_1.AuthInvitationQuerySchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        await resolveQueryActor(caller, query.workspaceId);
        const now = (0, trusted_boundary_1.nowIso)();
        let snapshot;
        if (query.workspaceId !== null) {
            snapshot = await (0, trusted_boundary_1.db)()
                .collection('invitations')
                .where('workspaceId', '==', query.workspaceId)
                .get();
        }
        else {
            snapshot = await (0, trusted_boundary_1.db)().collection('invitations').get();
        }
        const invitations = [];
        for (const doc of snapshot.docs) {
            let invitation = toPublicInvitation(doc.id, doc.data());
            if (invitation.status === 'PENDING' &&
                (0, trusted_boundary_1.isInvitationExpired)(invitation, now)) {
                await markExpiredInvitation(doc.ref, invitation, now);
                invitation = { ...invitation, status: 'EXPIRED', updatedAt: now };
            }
            invitations.push(invitation);
        }
        const filtered = invitations
            .filter((invitation) => (query.status === undefined || invitation.status === query.status) &&
            (query.purpose === undefined ||
                invitation.purpose === query.purpose) &&
            (query.invitedRole === undefined ||
                invitation.invitedRole === query.invitedRole) &&
            (query.email === undefined || invitation.email === query.email))
            .sort((a, b) => a.issuedAt === b.issuedAt
            ? a.id.localeCompare(b.id)
            : a.issuedAt.localeCompare(b.issuedAt));
        return (0, trusted_boundary_1.succeeded)(paginateItems(filtered, query.cursor, query.limit));
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
exports.listAuthAuditEvents = (0, https_1.onCall)(async (request) => {
    try {
        const query = (0, trusted_boundary_1.parseCallableInput)(domain_1.AuthAuditQuerySchema, request.data);
        const caller = await (0, trusted_boundary_1.authenticate)(request);
        await resolveQueryActor(caller, query.workspaceId);
        let snapshot;
        if (query.workspaceId !== null) {
            snapshot = await (0, trusted_boundary_1.db)()
                .collection('authAuditEvents')
                .where('workspaceId', '==', query.workspaceId)
                .get();
        }
        else {
            snapshot = await (0, trusted_boundary_1.db)().collection('authAuditEvents').get();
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
                serverTimestamp: typeof data['serverTimestamp'] === 'string'
                    ? data['serverTimestamp']
                    : FIELD_EPOCH,
                metadata: data['metadata'] ?? null,
            };
        })
            .filter((event) => (query.operation === undefined ||
            event.operation === query.operation) &&
            (query.targetType === undefined ||
                event.targetType === query.targetType) &&
            (query.targetId === undefined || event.targetId === query.targetId) &&
            (query.actorUserId === undefined ||
                event.actor?.userId === query.actorUserId) &&
            (query.fromTimestamp === undefined ||
                event.serverTimestamp >= query.fromTimestamp) &&
            (query.toTimestamp === undefined ||
                event.serverTimestamp <= query.toTimestamp))
            .sort((a, b) => a.serverTimestamp.localeCompare(b.serverTimestamp));
        return (0, trusted_boundary_1.succeeded)(paginateItems(events, query.cursor, query.limit));
    }
    catch (error) {
        if (error instanceof trusted_boundary_1.DomainFailure)
            return (0, trusted_boundary_1.failed)(error.code, error.retryAfterSeconds);
        throw error;
    }
});
//# sourceMappingURL=handlers.js.map