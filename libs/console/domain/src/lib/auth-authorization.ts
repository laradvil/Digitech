import type {
  AccountStatus,
  ActorContext,
  AuthOperationError,
  AuthSessionState,
  Id,
  IdempotencyKey,
  ISODate,
  WorkspaceId,
  WorkspaceMembership,
  WorkspaceRole,
} from './schemas';

/**
 * Phase 00 trusted actor/workspace resolution, deny-by-default
 * authorization, and commit-time state expectation (Plan Section B).
 *
 * These pure functions encode the contract rules adapters must enforce at
 * the trusted boundary. They never accept caller-supplied authority: the
 * actor is derived from the verified session state plus server-side
 * account/membership records loaded by the adapter from the verified
 * identity — never from client-provided user IDs, roles, or grants.
 * `activeWorkspaceId` selection is context, not authority, and is
 * revalidated against membership on every resolution.
 */

export interface TrustedActorResolutionInput {
  /** Verified session state snapshot from the trusted boundary. */
  readonly session: AuthSessionState;
  /** Identity-global account status loaded server-side for the session user. */
  readonly accountStatus: AccountStatus;
  /** Server-side membership records for the session user (all workspaces). */
  readonly memberships: readonly WorkspaceMembership[];
  /** Requested active workspace context (untrusted selection, validated here). */
  readonly requestedActiveWorkspaceId?: WorkspaceId | null;
}

export type TrustedActorResolutionResult =
  | {
      readonly outcome: 'RESOLVED';
      readonly context: ActorContext;
      /** The actor's membership in the active workspace, when one exists. */
      readonly membership: WorkspaceMembership | null;
    }
  | { readonly outcome: 'FAILED'; readonly error: AuthOperationError };

function resolutionFailure(
  code: AuthOperationError['code'],
): TrustedActorResolutionResult {
  return { outcome: 'FAILED', error: { code } };
}

/**
 * Resolves the trusted actor context for a protected operation.
 * Deny-by-default: only an `ACTIVE`, unlocked session for an `ACTIVE`
 * account with an `ACTIVE` membership (workspace actors) resolves.
 */
export function resolveTrustedActor(
  input: TrustedActorResolutionInput,
): TrustedActorResolutionResult {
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
    if (
      input.requestedActiveWorkspaceId != null &&
      input.requestedActiveWorkspaceId !== actor.workspaceId
    ) {
      return resolutionFailure('FORBIDDEN');
    }
    const membership =
      input.memberships.find(
        (entry) =>
          entry.userId === actor.userId &&
          entry.workspaceId === actor.workspaceId,
      ) ?? null;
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
  const membership =
    requestedWorkspaceId === null
      ? null
      : (input.memberships.find(
          (entry) =>
            entry.userId === actor.userId &&
            entry.workspaceId === requestedWorkspaceId &&
            entry.status === 'ACTIVE',
        ) ?? null);

  return {
    outcome: 'RESOLVED',
    context: { actor, activeWorkspaceId: requestedWorkspaceId },
    membership,
  };
}

/** Privileged Phase 00 auth actions evaluated deny-by-default. */
export const AUTH_AUTHORIZATION_ACTIONS = [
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
] as const;

export type AuthAuthorizationAction =
  (typeof AUTH_AUTHORIZATION_ACTIONS)[number];

export interface AuthAuthorizationRequest {
  /** Trusted actor resolved by `resolveTrustedActor` (never caller-supplied). */
  readonly actorContext: ActorContext;
  readonly action: AuthAuthorizationAction;
  /** Workspace the operation targets; required for workspace-scoped actions. */
  readonly targetWorkspaceId?: WorkspaceId | null;
  /** Server-side membership record of the target member, when applicable. */
  readonly targetMembership?: WorkspaceMembership | null;
  /** User the operation targets (e.g. session owner, transfer recipient). */
  readonly targetUserId?: Id;
  /** Role being assigned/transferred; workspace roles only (never `ADMIN`). */
  readonly targetRole?: WorkspaceRole;
  /**
   * Server-counted active owners of the target workspace, rechecked at
   * commit time. Required to suspend/revoke an `OWNER` membership.
   */
  readonly activeOwnerCount?: number;
  /** Workspace-level transfer permission flag, loaded server-side. */
  readonly workspaceTransfersAllowed?: boolean;
  /** Second-person approver for support recovery (distinct from actor and target). */
  readonly approverUserId?: Id | null;
}

export type AuthAuthorizationDecision =
  | { readonly allowed: true; readonly auditRequired: boolean }
  | {
      readonly allowed: false;
      readonly code: 'FORBIDDEN' | 'CONFLICT';
      readonly reason: string;
    };

function denied(
  code: 'FORBIDDEN' | 'CONFLICT',
  reason: string,
): AuthAuthorizationDecision {
  return { allowed: false, code, reason };
}

function allowed(auditRequired: boolean): AuthAuthorizationDecision {
  return { allowed: true, auditRequired };
}

/**
 * True when `userId` is an active `OWNER` of the workspace and no other
 * active owner remains — the last-owner condition protected at commit time.
 */
export function isLastActiveOwner(
  memberships: readonly WorkspaceMembership[],
  workspaceId: WorkspaceId,
  userId: Id,
): boolean {
  const isActiveOwner = (entry: WorkspaceMembership): boolean =>
    entry.workspaceId === workspaceId &&
    entry.role === 'OWNER' &&
    entry.status === 'ACTIVE';

  return (
    memberships.some(
      (entry) => entry.userId === userId && isActiveOwner(entry),
    ) &&
    !memberships.some(
      (entry) => entry.userId !== userId && isActiveOwner(entry),
    )
  );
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
export function authorizeAuthAction(
  request: AuthAuthorizationRequest,
): AuthAuthorizationDecision {
  const { actorContext, action } = request;
  const { actor } = actorContext;
  const targetWorkspaceId = request.targetWorkspaceId ?? null;
  const isGlobalAdmin = actor.scope === 'GLOBAL';
  const isWorkspaceOwner =
    actor.scope === 'WORKSPACE' && actor.workspaceRole === 'OWNER';

  // Last-owner protection applies to member suspend/revoke for every actor.
  if (
    (action === 'SUSPEND_WORKSPACE_MEMBER' ||
      action === 'REVOKE_WORKSPACE_MEMBER') &&
    request.targetMembership?.role === 'OWNER' &&
    (request.activeOwnerCount === undefined || request.activeOwnerCount <= 1)
  ) {
    return denied(
      'CONFLICT',
      'The last active workspace OWNER cannot be suspended or revoked until another eligible OWNER is active.',
    );
  }

  switch (action) {
    case 'PLATFORM_ADMIN_WRITE':
    case 'INITIATE_PASSWORD_RESET':
    case 'REVOKE_ACCOUNT_ACCESS':
    case 'RECOVER_LAST_OWNER':
      return isGlobalAdmin
        ? allowed(true)
        : denied(
            'FORBIDDEN',
            'This action requires a platform ADMIN resolved at the trusted boundary.',
          );

    case 'ADMIN_SUPPORT_RECOVERY': {
      if (!isGlobalAdmin) {
        return denied(
          'FORBIDDEN',
          'Support recovery requires a platform ADMIN resolved at the trusted boundary.',
        );
      }
      const approver = request.approverUserId ?? null;
      if (
        approver === null ||
        approver === actor.userId ||
        approver === request.targetUserId
      ) {
        return denied(
          'FORBIDDEN',
          'Support recovery requires a second-person approver distinct from the requesting and target ADMIN.',
        );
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
        : denied(
            'FORBIDDEN',
            'Only a platform ADMIN or the owning workspace OWNER may perform this action in its workspace.',
          );

    case 'SUSPEND_WORKSPACE_MEMBER':
    case 'REVOKE_WORKSPACE_MEMBER':
    case 'ASSIGN_WORKSPACE_ROLE': {
      const { targetMembership } = request;
      if (
        targetWorkspaceId === null ||
        targetMembership === null ||
        targetMembership === undefined ||
        targetMembership.workspaceId !== targetWorkspaceId
      ) {
        return denied(
          'FORBIDDEN',
          'The target membership must belong to the target workspace.',
        );
      }
      if (targetMembership.userId === actor.userId) {
        return denied(
          'FORBIDDEN',
          'An actor cannot suspend, revoke, or reassign its own membership.',
        );
      }
      if (isGlobalAdmin) {
        return allowed(true);
      }
      return isWorkspaceOwner && targetWorkspaceId === actor.workspaceId
        ? allowed(true)
        : denied(
            'FORBIDDEN',
            'Only a platform ADMIN or the owning workspace OWNER may manage members of its workspace.',
          );
    }

    case 'TRANSFER_WORKSPACE_ACCESS': {
      if (targetWorkspaceId === null) {
        return denied('FORBIDDEN', 'A target workspace is required.');
      }
      if (isGlobalAdmin) {
        return allowed(true);
      }
      if (!isWorkspaceOwner || targetWorkspaceId !== actor.workspaceId) {
        return denied(
          'FORBIDDEN',
          'Only a platform ADMIN or the owning workspace OWNER may transfer workspace access.',
        );
      }
      return request.workspaceTransfersAllowed === true
        ? allowed(true)
        : denied(
            'FORBIDDEN',
            'Workspace-level transfer permission is not enabled for this workspace.',
          );
    }

    case 'REVOKE_SESSION': {
      const { targetUserId, targetMembership } = request;
      if (targetUserId === undefined) {
        return denied('FORBIDDEN', 'A target session owner is required.');
      }
      if (
        targetMembership != null &&
        targetMembership.userId !== targetUserId
      ) {
        return denied(
          'FORBIDDEN',
          'The supplied target membership does not belong to the target session owner.',
        );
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
        : denied(
            'FORBIDDEN',
            'Only the session owner, a platform ADMIN, or the owning workspace OWNER may revoke this session.',
          );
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
export function authorizeAuthTenantQuery(
  actorContext: ActorContext,
  workspaceId: WorkspaceId | null,
): AuthAuthorizationDecision {
  const { actor } = actorContext;
  if (actor.scope === 'GLOBAL') {
    return allowed(false);
  }
  return workspaceId !== null && workspaceId === actor.workspaceId
    ? allowed(false)
    : denied(
        'FORBIDDEN',
        'A workspace actor may only query its own workspace with an explicit workspace scope.',
      );
}

/** Commit-time idempotency/concurrency expectation for a state transition. */
export interface AuthStateExpectation<TStatus extends string> {
  readonly idempotencyKey: IdempotencyKey;
  readonly expectedStatus: TStatus;
  readonly expectedUpdatedAt?: ISODate;
}

export type AuthStateExpectationDecision<TStatus extends string> =
  | { readonly outcome: 'PROCEED' }
  | { readonly outcome: 'ALREADY_APPLIED'; readonly currentStatus: TStatus }
  | {
      readonly outcome: 'CONFLICT';
      readonly currentStatus: TStatus;
      readonly error: AuthOperationError;
    };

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
export function evaluateStateExpectation<TStatus extends string>(params: {
  readonly currentStatus: TStatus;
  readonly currentUpdatedAt?: ISODate | null;
  readonly expectation: AuthStateExpectation<TStatus>;
  readonly appliedStatus: TStatus;
}): AuthStateExpectationDecision<TStatus> {
  const { currentStatus, expectation } = params;

  if (currentStatus === params.appliedStatus) {
    return { outcome: 'ALREADY_APPLIED', currentStatus };
  }

  const staleStatus = currentStatus !== expectation.expectedStatus;
  const staleRevision =
    expectation.expectedUpdatedAt !== undefined &&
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
