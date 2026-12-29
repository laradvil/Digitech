"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DomainFailure = void 0;
exports.db = db;
exports.auth = auth;
exports.succeeded = succeeded;
exports.failed = failed;
exports.nowIso = nowIso;
exports.addMs = addMs;
exports.parseCallableInput = parseCallableInput;
exports.authenticate = authenticate;
exports.hasTotpSecondFactor = hasTotpSecondFactor;
exports.toAccountDoc = toAccountDoc;
exports.loadAccount = loadAccount;
exports.loadAccountByEmail = loadAccountByEmail;
exports.toMembership = toMembership;
exports.loadMembershipsForUser = loadMembershipsForUser;
exports.resolveActor = resolveActor;
exports.globalAdminActor = globalAdminActor;
exports.workspaceActor = workspaceActor;
exports.authorize = authorize;
exports.authorizeTenantQuery = authorizeTenantQuery;
exports.checkExpectation = checkExpectation;
exports.auditInTx = auditInTx;
exports.recordAudit = recordAudit;
exports.bucketKey = bucketKey;
exports.runIdempotent = runIdempotent;
exports.rateLimitRetryAfter = rateLimitRetryAfter;
exports.recordRateLimitFailure = recordRateLimitFailure;
exports.clearRateLimit = clearRateLimit;
exports.recordWindowedAttempt = recordWindowedAttempt;
exports.toSessionDoc = toSessionDoc;
exports.loadSession = loadSession;
exports.effectiveSessionState = effectiveSessionState;
exports.isInvitationExpired = isInvitationExpired;
exports.sessionToDomainState = sessionToDomainState;
exports.membershipRole = membershipRole;
exports.asWorkspaceId = asWorkspaceId;
exports.asMembershipStatus = asMembershipStatus;
const node_crypto_1 = require("node:crypto");
const domain_1 = require("@console/domain");
const app_1 = require("firebase-admin/app");
const auth_1 = require("firebase-admin/auth");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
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
if ((0, app_1.getApps)().length === 0) {
    (0, app_1.initializeApp)();
}
function db() {
    return (0, firestore_1.getFirestore)((0, app_1.getApp)());
}
function auth() {
    return (0, auth_1.getAuth)((0, app_1.getApp)());
}
/** Domain-shaped failure carrying a bounded Phase 00 error code. */
class DomainFailure extends Error {
    code;
    retryAfterSeconds;
    constructor(code, retryAfterSeconds) {
        super(code);
        this.code = code;
        this.name = 'DomainFailure';
        this.retryAfterSeconds = retryAfterSeconds;
    }
}
exports.DomainFailure = DomainFailure;
function succeeded(value) {
    return { outcome: 'SUCCEEDED', value };
}
function failed(code, retryAfterSeconds) {
    return {
        outcome: 'FAILED',
        error: retryAfterSeconds === undefined ? { code } : { code, retryAfterSeconds },
    };
}
function nowIso() {
    return new Date().toISOString();
}
function addMs(timestamp, milliseconds) {
    return (0, domain_1.addAuthDurationMs)(timestamp, milliseconds);
}
/** Validates callable input; malformed input is an invalid-argument error. */
function parseCallableInput(schema, data) {
    const result = schema.safeParse(data ?? {});
    if (!result.success) {
        throw new https_1.HttpsError('invalid-argument', `Invalid input: ${result.error.issues
            .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
            .join('; ')}`);
    }
    return result.data;
}
/**
 * Authenticates a callable request. When a raw bearer token is present
 * it is verified explicitly with `checkRevoked = true` (D9); otherwise
 * the framework-verified `request.auth` is used. Throws
 * `DomainFailure('UNAUTHENTICATED')` when no usable identity exists.
 */
async function authenticate(request) {
    const header = request.rawRequest?.headers?.authorization;
    const bearer = Array.isArray(header) ? header[0] : header;
    if (bearer?.startsWith('Bearer ')) {
        let decoded;
        try {
            decoded = await auth().verifyIdToken(bearer.slice('Bearer '.length), true);
        }
        catch {
            throw new DomainFailure('UNAUTHENTICATED');
        }
        return toCaller(decoded);
    }
    if (request.auth?.uid) {
        return toCaller(request.auth);
    }
    throw new DomainFailure('UNAUTHENTICATED');
}
function toCaller(token) {
    const authTime = typeof token.auth_time === 'number' ? token.auth_time * 1000 : 0;
    return {
        uid: token.uid,
        email: typeof token.email === 'string' ? token.email : null,
        token,
        authTimeMs: authTime,
    };
}
function hasTotpSecondFactor(caller) {
    return caller.token.firebase?.sign_in_second_factor === 'totp';
}
const EPOCH = '1970-01-01T00:00:00.000Z';
function asString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}
function asIsoDate(value) {
    const text = asString(value);
    return text !== null && !Number.isNaN(Date.parse(text)) ? text : null;
}
function asAccountStatus(value) {
    return typeof value === 'string' &&
        domain_1.ACCOUNT_STATUSES.includes(value)
        ? value
        : 'PENDING_ACTIVATION';
}
function toAccountDoc(data) {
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
async function loadAccount(uid) {
    const snapshot = await db().collection('accounts').doc(uid).get();
    return snapshot.exists ? toAccountDoc(snapshot.data()) : null;
}
async function loadAccountByEmail(email) {
    const query = await db()
        .collection('accounts')
        .where('email', '==', email)
        .limit(1)
        .get();
    const doc = query.docs[0];
    return doc ? { uid: doc.id, account: toAccountDoc(doc.data()) } : null;
}
function toMembership(docId, workspaceId, data) {
    const updatedAt = asIsoDate(data?.updatedAt) ?? EPOCH;
    return domain_1.WorkspaceMembershipSchema.parse({
        id: asString(data?.id) ?? docId,
        userId: asString(data?.userId) ?? docId,
        workspaceId: asString(data?.workspaceId) ?? workspaceId,
        role: data?.role === 'OWNER' ? 'OWNER' : 'CASHIER',
        status: ['PENDING', 'ACTIVE', 'SUSPENDED', 'REVOKED'].includes(data?.status)
            ? data.status
            : 'PENDING',
        joinedAt: asIsoDate(data?.joinedAt) ?? asIsoDate(data?.createdAt),
        createdAt: asIsoDate(data?.createdAt) ?? updatedAt,
        updatedAt,
    });
}
async function loadMembershipsForUser(uid) {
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
function sortMemberships(memberships) {
    return [...memberships].sort((a, b) => a.createdAt === b.createdAt
        ? a.id.localeCompare(b.id)
        : a.createdAt.localeCompare(b.createdAt));
}
/**
 * Resolves the trusted actor for a protected operation from live
 * Firestore state and runs the domain `resolveTrustedActor` rules on a
 * synthesized ACTIVE session snapshot. Platform ADMINs additionally
 * require a TOTP second factor and an ENROLLED account.
 */
async function resolveActor(caller, requestedActiveWorkspaceId) {
    const account = await loadAccount(caller.uid);
    if (!account)
        throw new DomainFailure('UNAUTHENTICATED');
    let preliminary;
    let memberships = [];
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
    }
    else {
        memberships = sortMemberships(await loadMembershipsForUser(caller.uid));
        const requested = requestedActiveWorkspaceId
            ? memberships.find((entry) => entry.workspaceId === requestedActiveWorkspaceId)
            : undefined;
        const chosen = requested ??
            memberships.find((entry) => entry.status === 'ACTIVE') ??
            memberships[0];
        if (!chosen)
            throw new DomainFailure('SESSION_REVOKED');
        preliminary = {
            scope: 'WORKSPACE',
            userId: caller.uid,
            email: caller.email ?? account.email,
            workspaceId: chosen.workspaceId,
            workspaceRole: chosen.role,
        };
    }
    const now = nowIso();
    const sessionState = domain_1.AuthSessionStateSchema.parse({
        status: 'ACTIVE',
        id: 'trusted-boundary',
        actor: preliminary,
        activeWorkspaceId: preliminary.scope === 'WORKSPACE'
            ? preliminary.workspaceId
            : (requestedActiveWorkspaceId ?? null),
        authenticatedAt: now,
        expiresAt: addMs(now, 60 * 60 * 1000),
        lastActivityAt: now,
    });
    const resolution = (0, domain_1.resolveTrustedActor)({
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
function globalAdminActor(uid, email) {
    return { scope: 'GLOBAL', userId: uid, email, platformRole: 'ADMIN' };
}
function workspaceActor(membership, email) {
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
function authorize(context, action, params = {}) {
    const decision = (0, domain_1.authorizeAuthAction)({
        actorContext: context,
        action,
        ...params,
    });
    if (!decision.allowed)
        throw new DomainFailure(decision.code);
    return decision;
}
function authorizeTenantQuery(context, workspaceId) {
    const decision = (0, domain_1.authorizeAuthTenantQuery)(context, workspaceId);
    if (!decision.allowed)
        throw new DomainFailure(decision.code);
}
/** Commit-time expectation check; throws `CONFLICT`, returns ALREADY_APPLIED when applicable. */
function checkExpectation(params) {
    const decision = (0, domain_1.evaluateStateExpectation)({
        currentStatus: params.currentStatus,
        currentUpdatedAt: params.currentUpdatedAt ?? null,
        expectation: {
            idempotencyKey: params.idempotencyKey,
            expectedStatus: params.expectedStatus,
            expectedUpdatedAt: params.expectedUpdatedAt,
        },
        appliedStatus: params.appliedStatus,
    });
    if (decision.outcome === 'CONFLICT')
        throw new DomainFailure('CONFLICT');
    return decision.outcome === 'ALREADY_APPLIED' ? 'ALREADY_APPLIED' : 'PROCEED';
}
// ---------------------------------------------------------------------------
// Audit (immutable, redacted, inside the caller's transaction)
// ---------------------------------------------------------------------------
function auditInTx(tx, params) {
    if (!(0, domain_1.isAuthAuditRequired)(params.operation)) {
        throw new Error(`Audit operation ${params.operation} is not required.`);
    }
    const ref = db().collection('authAuditEvents').doc();
    const input = domain_1.RecordAuthAuditInputSchema.parse({
        actor: params.actor,
        workspaceId: params.workspaceId,
        operation: params.operation,
        targetType: params.targetType,
        targetId: params.targetId,
        metadata: (0, domain_1.redactAuthAuditMetadata)(params.metadata ?? null),
    });
    const event = domain_1.AuthAuditEventSchema.parse({
        ...input,
        id: ref.id,
        serverTimestamp: params.serverTimestamp ?? nowIso(),
    });
    tx.set(ref, { ...event });
    return ref;
}
async function recordAudit(params) {
    await db().runTransaction(async (tx) => {
        auditInTx(tx, params);
    });
}
// ---------------------------------------------------------------------------
// Idempotency (stored successful results, replayed verbatim)
// ---------------------------------------------------------------------------
function sha256Hex(value) {
    return (0, node_crypto_1.createHash)('sha256').update(value, 'utf8').digest('hex');
}
function bucketKey(...parts) {
    return sha256Hex(parts.join(':'));
}
/**
 * Runs `work` inside a transaction recorded under `authIdempotency`:
 * a replayed key returns the stored successful result without
 * re-applying the mutation; domain failures are not stored.
 */
async function runIdempotent(operation, idempotencyKey, work) {
    const ref = db()
        .collection('authIdempotency')
        .doc(bucketKey(operation, idempotencyKey));
    try {
        return await db().runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            if (snapshot.exists) {
                return snapshot.data()?.result;
            }
            const value = await work(tx);
            const result = { outcome: 'SUCCEEDED', value };
            tx.set(ref, {
                operation,
                key: idempotencyKey,
                result,
                createdAt: nowIso(),
            });
            return result;
        });
    }
    catch (error) {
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
async function rateLimitRetryAfter(bucket) {
    const snapshot = await db().collection('authRateLimits').doc(bucket).get();
    if (!snapshot.exists)
        return null;
    const cooldownUntil = snapshot.data()?.cooldownUntil;
    if (typeof cooldownUntil !== 'string')
        return null;
    const remainingMs = Date.parse(cooldownUntil) - Date.parse(nowIso());
    return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : null;
}
/**
 * Records one failure in a bucket; when the consecutive count reaches
 * `maxAttempts` within `windowMs`, a cooldown (exponential per episode,
 * capped at 15 minutes) starts and its retry-after is returned.
 */
async function recordRateLimitFailure(bucket, opts) {
    const ref = db().collection('authRateLimits').doc(bucket);
    const now = nowIso();
    return db().runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        const data = snapshot.exists ? snapshot.data() : undefined;
        const windowStart = typeof data?.windowStart === 'string' ? data.windowStart : now;
        const episodes = typeof data?.episodes === 'number' ? data.episodes : 0;
        let attempts = typeof data?.attempts === 'number' ? data.attempts : 0;
        attempts =
            Date.parse(now) - Date.parse(windowStart) > opts.windowMs ? 0 : attempts;
        attempts += 1;
        let cooldownUntil = null;
        let nextEpisodes = episodes;
        let retryAfter = null;
        if (attempts >= opts.maxAttempts) {
            nextEpisodes = episodes + 1;
            retryAfter = Math.min(opts.cooldownBaseSeconds * 2 ** (nextEpisodes - 1), 15 * 60);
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
async function clearRateLimit(bucket) {
    await db().collection('authRateLimits').doc(bucket).delete();
}
/** Fixed-window attempt counter; false once `maxAttempts` is reached in the window. */
async function recordWindowedAttempt(bucket, maxAttempts, windowMs) {
    const ref = db().collection('authRateLimits').doc(bucket);
    const now = nowIso();
    return db().runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        const data = snapshot.exists ? snapshot.data() : undefined;
        const windowStart = typeof data?.windowStart === 'string' ? data.windowStart : now;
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
const SESSION_STATES = [
    'UNAUTHENTICATED',
    'MFA_PENDING',
    'ACTIVE',
    'LOCKED',
    'EXPIRED',
    'REVOKED',
];
function toSessionDoc(docId, data) {
    const updatedAt = asIsoDate(data?.updatedAt) ?? EPOCH;
    const authenticatedAt = asIsoDate(data?.authenticatedAt) ?? updatedAt;
    const rawState = data?.state ?? data?.status;
    return {
        id: asString(data?.id) ?? docId,
        uid: asString(data?.uid) ?? asString(data?.userId) ?? '',
        email: asString(data?.email) ?? '',
        state: typeof rawState === 'string' && SESSION_STATES.includes(rawState)
            ? rawState
            : 'REVOKED',
        actor: data?.actor ?? null,
        activeWorkspaceId: asString(data?.activeWorkspaceId),
        authenticatedAt,
        expiresAt: asIsoDate(data?.expiresAt) ?? authenticatedAt,
        lastActivityAt: asIsoDate(data?.lastActivityAt) ?? authenticatedAt,
        lockedAt: asIsoDate(data?.lockedAt),
        mfaChallengeExpiresAt: asIsoDate(data?.mfaChallengeExpiresAt),
        failedUnlockAttempts: typeof data?.failedUnlockAttempts === 'number'
            ? data.failedUnlockAttempts
            : 0,
        totpFailedAttempts: typeof data?.totpFailedAttempts === 'number'
            ? data.totpFailedAttempts
            : 0,
        signedOut: data?.signedOut === true,
        revokedAt: asIsoDate(data?.revokedAt),
        createdAt: asIsoDate(data?.createdAt) ?? updatedAt,
        updatedAt,
    };
}
async function loadSession(sessionId) {
    const snapshot = await db().collection('authSessions').doc(sessionId).get();
    return snapshot.exists ? toSessionDoc(snapshot.id, snapshot.data()) : null;
}
/** Effective session status after lazy 12h-expiry / 15m-idle / MFA-expiry transitions. */
function effectiveSessionState(session, now) {
    if (session.state === 'MFA_PENDING' &&
        session.mfaChallengeExpiresAt !== null &&
        Date.parse(now) >= Date.parse(session.mfaChallengeExpiresAt)) {
        return 'EXPIRED';
    }
    if (session.state !== 'ACTIVE' && session.state !== 'LOCKED') {
        return session.state;
    }
    if ((0, domain_1.evaluateAuthSessionAge)({ authenticatedAt: session.authenticatedAt, now })
        .expired) {
        return 'EXPIRED';
    }
    if (session.state === 'ACTIVE' &&
        (0, domain_1.evaluateAuthIdleLock)({ lastActivityAt: session.lastActivityAt, now }).locked) {
        return 'LOCKED';
    }
    return session.state;
}
function isInvitationExpired(invitation, now) {
    return (0, domain_1.evaluateAuthInvitationExpiry)({
        issuedAt: invitation.issuedAt,
        expiresAt: invitation.expiresAt,
        now,
    }).expired;
}
function sessionToDomainState(session, actor, now) {
    const status = effectiveSessionState(session, now);
    switch (status) {
        case 'UNAUTHENTICATED':
            return domain_1.AuthSessionStateSchema.parse({ status: 'UNAUTHENTICATED' });
        case 'MFA_PENDING':
            return domain_1.AuthSessionStateSchema.parse({
                status: 'MFA_PENDING',
                id: session.id,
                userId: session.uid,
                email: session.email,
                authenticatedAt: session.authenticatedAt,
                mfaChallengeExpiresAt: session.mfaChallengeExpiresAt ?? session.expiresAt,
            });
        case 'ACTIVE':
        case 'LOCKED': {
            if (!actor)
                throw new DomainFailure('SESSION_REVOKED');
            const base = {
                id: session.id,
                actor,
                activeWorkspaceId: actor.scope === 'WORKSPACE'
                    ? actor.workspaceId
                    : session.activeWorkspaceId,
                authenticatedAt: session.authenticatedAt,
                expiresAt: session.expiresAt,
                lastActivityAt: session.lastActivityAt,
            };
            return domain_1.AuthSessionStateSchema.parse(status === 'ACTIVE'
                ? { status: 'ACTIVE', ...base }
                : {
                    status: 'LOCKED',
                    ...base,
                    lockedAt: session.lockedAt ??
                        addMs(session.lastActivityAt, domain_1.AUTH_SESSION_IDLE_LOCK_MS),
                });
        }
        case 'EXPIRED':
            return domain_1.AuthSessionStateSchema.parse({
                status: 'EXPIRED',
                id: session.id,
                userId: session.uid,
                email: session.email,
                authenticatedAt: session.authenticatedAt,
                expiresAt: session.expiresAt,
            });
        case 'REVOKED':
            return domain_1.AuthSessionStateSchema.parse({
                status: 'REVOKED',
                id: session.id,
                userId: session.uid,
                email: session.email,
                authenticatedAt: session.authenticatedAt,
                expiresAt: session.expiresAt,
            });
    }
}
function membershipRole(membership) {
    return membership?.role ?? null;
}
function asWorkspaceId(value) {
    return typeof value === 'string' && value.length > 0
        ? value
        : null;
}
function asMembershipStatus(value) {
    return value === 'PENDING' ||
        value === 'ACTIVE' ||
        value === 'SUSPENDED' ||
        value === 'REVOKED'
        ? value
        : undefined;
}
//# sourceMappingURL=trusted-boundary.js.map