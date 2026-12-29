"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AUTH_AUTHORIZATION_ACTIONS = void 0;
exports.resolveTrustedActor = resolveTrustedActor;
exports.isLastActiveOwner = isLastActiveOwner;
exports.authorizeAuthAction = authorizeAuthAction;
exports.authorizeAuthTenantQuery = authorizeAuthTenantQuery;
exports.evaluateStateExpectation = evaluateStateExpectation;
function resolutionFailure(code) {
    return { outcome: 'FAILED', error: { code } };
}
/**
 * Resolves the trusted actor context for a protected operation.
 * Deny-by-default: only an `ACTIVE`, unlocked session for an `ACTIVE`
 * account with an `ACTIVE` membership (workspace actors) resolves.
 */
function resolveTrustedActor(input) {
    const { session } = input;
    switch (session.status) {
        case 'UNAUTHENTICATED':
        case 'MFA_PENDING':
            return resolutionFailure('UNAUTHENTICATED');
        case 'LOCKED':
            return resolutionFailure('SESSION_LOCKED');
        case 'EXPIRED':
            return resolutionFailure('SESSION_EXPIRED');
        case 'REVOKED':
            return resolutionFailure('SESSION_REVOKED');
        case 'ACTIVE':
            break;
    }
    switch (input.accountStatus) {
        case 'ACTIVE':
            break;
        case 'PENDING_ACTIVATION':
            return resolutionFailure('UNAUTHENTICATED');
        case 'SUSPENDED':
        case 'DISABLED':
        case 'REVOKED':
        case 'DELETED':
            return resolutionFailure('SESSION_REVOKED');
    }
    const { actor } = session;
    if (actor.scope === 'WORKSPACE') {
        if (input.requestedActiveWorkspaceId != null &&
            input.requestedActiveWorkspaceId !== actor.workspaceId) {
            return resolutionFailure('FORBIDDEN');
        }
        const membership = input.memberships.find((entry) => entry.userId === actor.userId &&
            entry.workspaceId === actor.workspaceId) ?? null;
        if (membership === null || membership.status !== 'ACTIVE') {
            return resolutionFailure('SESSION_REVOKED');
        }
        return {
            outcome: 'RESOLVED',
            context: { actor, activeWorkspaceId: actor.workspaceId },
            membership,
        };
    }
    const requestedWorkspaceId = input.requestedActiveWorkspaceId ?? null;
    const membership = requestedWorkspaceId === null
        ? null
        : (input.memberships.find((entry) => entry.userId === actor.userId &&
            entry.workspaceId === requestedWorkspaceId &&
            entry.status === 'ACTIVE') ?? null);
    return {
        outcome: 'RESOLVED',
        context: { actor, activeWorkspaceId: requestedWorkspaceId },
        membership,
    };
}
/** Privileged Phase 00 auth actions evaluated deny-by-default. */
exports.AUTH_AUTHORIZATION_ACTIONS = [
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
    'REVOKE_SESSION',
];
function denied(code, reason) {
    return { allowed: false, code, reason };
}
function allowed(auditRequired) {
    return { allowed: true, auditRequired };
}
/**
 * True when `userId` is an active `OWNER` of the workspace and no other
 * active owner remains — the last-owner condition protected at commit time.
 */
function isLastActiveOwner(memberships, workspaceId, userId) {
    const isActiveOwner = (entry) => entry.workspaceId === workspaceId &&
        entry.role === 'OWNER' &&
        entry.status === 'ACTIVE';
    return (memberships.some((entry) => entry.userId === userId && isActiveOwner(entry)) &&
        !memberships.some((entry) => entry.userId !== userId && isActiveOwner(entry)));
}
/**
 * Deny-by-default authorization for Phase 00 auth actions.
 *
 * - Platform `ADMIN` (global scope) may perform every action; every admin
 *   write requires audit.
 * - Workspace `OWNER` acts only inside its own workspace, can never grant
 *   platform `ADMIN` (workspace roles exclude it by schema), cannot act on
 *   itself or other workspaces, and cannot suspend/revoke the last active
 *   `OWNER` (checked for every actor kind on member suspend/revoke).
 * - Workspace `CASHIER` and cross-workspace attempts are denied.
 * - Support recovery additionally requires a second-person approver
 *   distinct from both the requesting `ADMIN` and the target `ADMIN`.
 */
function authorizeAuthAction(request) {
    const { actorContext, action } = request;
    const { actor } = actorContext;
    const targetWorkspaceId = request.targetWorkspaceId ?? null;
    const isGlobalAdmin = actor.scope === 'GLOBAL';
    const isWorkspaceOwner = actor.scope === 'WORKSPACE' && actor.workspaceRole === 'OWNER';
    // Last-owner protection applies to member suspend/revoke for every actor.
    if ((action === 'SUSPEND_WORKSPACE_MEMBER' ||
        action === 'REVOKE_WORKSPACE_MEMBER') &&
        request.targetMembership?.role === 'OWNER' &&
        (request.activeOwnerCount === undefined || request.activeOwnerCount <= 1)) {
        return denied('CONFLICT', 'The last active workspace OWNER cannot be suspended or revoked until another eligible OWNER is active.');
    }
    switch (action) {
        case 'PLATFORM_ADMIN_WRITE':
        case 'INITIATE_PASSWORD_RESET':
        case 'REVOKE_ACCOUNT_ACCESS':
        case 'RECOVER_LAST_OWNER':
            return isGlobalAdmin
                ? allowed(true)
                : denied('FORBIDDEN', 'This action requires a platform ADMIN resolved at the trusted boundary.');
        case 'ADMIN_SUPPORT_RECOVERY': {
            if (!isGlobalAdmin) {
                return denied('FORBIDDEN', 'Support recovery requires a platform ADMIN resolved at the trusted boundary.');
            }
            const approver = request.approverUserId ?? null;
            if (approver === null ||
                approver === actor.userId ||
                approver === request.targetUserId) {
                return denied('FORBIDDEN', 'Support recovery requires a second-person approver distinct from the requesting and target ADMIN.');
            }
            return allowed(true);
        }
        case 'INVITE_WORKSPACE_MEMBER':
        case 'UPDATE_TRANSFER_PERMISSION':
            if (isGlobalAdmin) {
                return targetWorkspaceId === null
                    ? denied('FORBIDDEN', 'A target workspace is required.')
                    : allowed(true);
            }
            return isWorkspaceOwner && targetWorkspaceId === actor.workspaceId
                ? allowed(true)
                : denied('FORBIDDEN', 'Only a platform ADMIN or the owning workspace OWNER may perform this action in its workspace.');
        case 'SUSPEND_WORKSPACE_MEMBER':
        case 'REVOKE_WORKSPACE_MEMBER':
        case 'ASSIGN_WORKSPACE_ROLE': {
            const { targetMembership } = request;
            if (targetWorkspaceId === null ||
                targetMembership === null ||
                targetMembership === undefined ||
                targetMembership.workspaceId !== targetWorkspaceId) {
                return denied('FORBIDDEN', 'The target membership must belong to the target workspace.');
            }
            if (targetMembership.userId === actor.userId) {
                return denied('FORBIDDEN', 'An actor cannot suspend, revoke, or reassign its own membership.');
            }
            if (isGlobalAdmin) {
                return allowed(true);
            }
            return isWorkspaceOwner && targetWorkspaceId === actor.workspaceId
                ? allowed(true)
                : denied('FORBIDDEN', 'Only a platform ADMIN or the owning workspace OWNER may manage members of its workspace.');
        }
        case 'TRANSFER_WORKSPACE_ACCESS': {
            if (targetWorkspaceId === null) {
                return denied('FORBIDDEN', 'A target workspace is required.');
            }
            if (isGlobalAdmin) {
                return allowed(true);
            }
            if (!isWorkspaceOwner || targetWorkspaceId !== actor.workspaceId) {
                return denied('FORBIDDEN', 'Only a platform ADMIN or the owning workspace OWNER may transfer workspace access.');
            }
            return request.workspaceTransfersAllowed === true
                ? allowed(true)
                : denied('FORBIDDEN', 'Workspace-level transfer permission is not enabled for this workspace.');
        }
        case 'REVOKE_SESSION': {
            const { targetUserId, targetMembership } = request;
            if (targetUserId === undefined) {
                return denied('FORBIDDEN', 'A target session owner is required.');
            }
            if (targetMembership != null &&
                targetMembership.userId !== targetUserId) {
                return denied('FORBIDDEN', 'The supplied target membership does not belong to the target session owner.');
            }
            if (targetUserId === actor.userId) {
                return allowed(false);
            }
            if (isGlobalAdmin) {
                return allowed(true);
            }
            return isWorkspaceOwner &&
                targetMembership != null &&
                targetMembership.workspaceId === actor.workspaceId
                ? allowed(true)
                : denied('FORBIDDEN', 'Only the session owner, a platform ADMIN, or the owning workspace OWNER may revoke this session.');
        }
    }
}
/**
 * Tenant-scope guard for Phase 00 read queries (Plan Section B item 8).
 *
 * A workspace actor may only query its own workspace (`workspaceId` must
 * be present and equal to the actor's workspace); a `null` (global) scope
 * or any other workspace is denied. Only the global platform `ADMIN`
 * actor may use `null` (global) scope or query an arbitrary workspace.
 * Reads are not audited transitions, so `auditRequired` is false.
 */
function authorizeAuthTenantQuery(actorContext, workspaceId) {
    const { actor } = actorContext;
    if (actor.scope === 'GLOBAL') {
        return allowed(false);
    }
    return workspaceId !== null && workspaceId === actor.workspaceId
        ? allowed(false)
        : denied('FORBIDDEN', 'A workspace actor may only query its own workspace with an explicit workspace scope.');
}
/**
 * Evaluates a commit-time state expectation (replay + concurrency guard).
 *
 * - Already in the applied (target) status: `ALREADY_APPLIED` — adapters
 *   return the stored idempotent result for the idempotency key instead
 *   of re-applying the transition.
 * - Otherwise the current status (and `updatedAt`, when an expectation
 *   token is supplied) must match exactly, or the decision is `CONFLICT`
 *   and the adapter must reject without mutating.
 */
function evaluateStateExpectation(params) {
    const { currentStatus, expectation } = params;
    if (currentStatus === params.appliedStatus) {
        return { outcome: 'ALREADY_APPLIED', currentStatus };
    }
    const staleStatus = currentStatus !== expectation.expectedStatus;
    const staleRevision = expectation.expectedUpdatedAt !== undefined &&
        params.currentUpdatedAt !== expectation.expectedUpdatedAt;
    if (staleStatus || staleRevision) {
        return {
            outcome: 'CONFLICT',
            currentStatus,
            error: { code: 'CONFLICT' },
        };
    }
    return { outcome: 'PROCEED' };
}
//# sourceMappingURL=auth-authorization.js.map