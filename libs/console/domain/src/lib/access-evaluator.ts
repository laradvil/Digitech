import { ConsoleCapability, toAccessPermission } from './access-policy';
import { CONSOLE_BASE_URL } from './constants';
import type {
  WorkspaceId,
  AccessRole,
  AccessGrant,
  UserRoleAssignment,
  User,
  AccessPermission,
  Id,
} from './schemas';
import {
  ACCESS_PERMISSION_SPECS,
  LANDING_ROUTE_CAPABILITY_ORDER,
} from './schemas';

export interface AuthorizationSnapshot {
  readonly activeWorkspaceId: WorkspaceId | null;
  readonly roles: readonly AccessRole[];
  readonly grants: readonly AccessGrant[];
  readonly assignments: readonly UserRoleAssignment[];
}

export function isActorWorkspaceAuthorized(
  actor: Pick<User, 'role' | 'status' | 'workspaceId'> | null,
  targetWorkspaceId: WorkspaceId | null,
): boolean {
  if (!actor || actor.status !== 'ACTIVE') return false;
  if (actor.role === 'ADMIN') return true;
  if (targetWorkspaceId === null) return false;
  return actor.workspaceId === targetWorkspaceId;
}

export function resolveActorScopeWorkspaceId(
  actor: Pick<User, 'role' | 'workspaceId'> | null,
): WorkspaceId | null {
  if (!actor) return null;
  return actor.role === 'ADMIN' ? null : actor.workspaceId;
}

export function evaluateUserPermissions(
  actor: User | null | undefined,
  snapshot: AuthorizationSnapshot,
): ReadonlySet<AccessPermission> {
  if (!actor || actor.status !== 'ACTIVE') {
    return new Set();
  }

  if (actor.role !== 'ADMIN') {
    if (!actor.workspaceId) return new Set();
    if (
      snapshot.activeWorkspaceId !== null &&
      actor.workspaceId !== snapshot.activeWorkspaceId
    ) {
      return new Set();
    }
  }

  const scopeWorkspaceId = resolveActorScopeWorkspaceId(actor);
  const assignment = snapshot.assignments.find(
    (entry) =>
      entry.userId === actor.id && entry.workspaceId === scopeWorkspaceId,
  );
  if (!assignment) {
    return new Set();
  }

  const role = snapshot.roles.find(
    (entry) =>
      entry.id === assignment.roleId &&
      entry.workspaceId === scopeWorkspaceId &&
      entry.archivedAt === null,
  );
  if (!role) {
    return new Set();
  }

  const permissions = new Set<AccessPermission>();
  for (const grant of snapshot.grants) {
    if (
      grant.roleId === role.id &&
      grant.workspaceId === scopeWorkspaceId &&
      grant.effect === 'ALLOW' &&
      grant.permission in ACCESS_PERMISSION_SPECS
    ) {
      permissions.add(grant.permission);
    }
  }
  return permissions;
}

export function hasEvaluatedPermission(
  actor: User | null | undefined,
  snapshot: AuthorizationSnapshot,
  permission: AccessPermission | ConsoleCapability,
): boolean {
  const normalized = toAccessPermission(permission);
  return evaluateUserPermissions(actor, snapshot).has(normalized);
}

export function resolveLandingRoute(
  permissions: ReadonlySet<AccessPermission>,
): string {
  for (const entry of LANDING_ROUTE_CAPABILITY_ORDER) {
    if (permissions.has(entry.permission)) {
      return entry.route;
    }
  }
  return `${CONSOLE_BASE_URL}/no-destination`;
}

export function missingSubsetPermissions(
  actorPermissions: ReadonlySet<AccessPermission>,
  requestedPermissions: readonly AccessPermission[],
): AccessPermission[] {
  return requestedPermissions.filter(
    (permission) => !actorPermissions.has(permission),
  );
}

export function canActorAssignRole(params: {
  readonly actor: Pick<User, 'role' | 'status' | 'workspaceId'>;
  readonly actorPermissions: ReadonlySet<AccessPermission>;
  readonly role: AccessRole;
  readonly rolePermissions: readonly AccessPermission[];
  readonly targetWorkspaceId: WorkspaceId | null;
}): { readonly allowed: boolean; readonly reason?: string } {
  const { actor, actorPermissions, role, rolePermissions, targetWorkspaceId } =
    params;

  if (actor.status !== 'ACTIVE') {
    return { allowed: false, reason: 'Actor account must be active.' };
  }
  if (role.archivedAt !== null) {
    return { allowed: false, reason: 'Cannot assign an archived role.' };
  }
  if (role.builtInRole === 'ADMIN' || role.workspaceId === null) {
    if (actor.role !== 'ADMIN') {
      return {
        allowed: false,
        reason: 'Workspace owners cannot assign the global ADMIN role.',
      };
    }
    if (targetWorkspaceId !== null) {
      return {
        allowed: false,
        reason: 'Global ADMIN role cannot be scoped to a single workspace.',
      };
    }
    return { allowed: true };
  }

  if (role.workspaceId !== targetWorkspaceId) {
    return {
      allowed: false,
      reason: 'Role does not belong to the target user scope.',
    };
  }
  if (actor.role !== 'ADMIN' && actor.workspaceId !== targetWorkspaceId) {
    return {
      allowed: false,
      reason: 'Cannot assign roles outside your workspace.',
    };
  }

  // Built-in workspace presets (CASHIER, OWNER) are assignable by authorized workspace admins
  // even when operational permissions like orders:write are withheld from OWNER.
  if (
    role.isLocked &&
    (role.builtInRole === 'CASHIER' || role.builtInRole === 'OWNER')
  ) {
    return { allowed: true };
  }

  const disallowed = missingSubsetPermissions(
    actorPermissions,
    rolePermissions,
  );
  if (disallowed.length > 0) {
    return {
      allowed: false,
      reason: `Cannot grant permissions outside your authority: ${disallowed.join(', ')}`,
    };
  }

  return { allowed: true };
}

export function countActiveWorkspaceOwners(params: {
  readonly workspaceId: WorkspaceId;
  readonly users: readonly User[];
  readonly roles: readonly AccessRole[];
  readonly assignments: readonly UserRoleAssignment[];
  readonly excludingUserId?: Id;
}): number {
  const ownerRoleIds = new Set(
    params.roles
      .filter(
        (role) =>
          role.workspaceId === params.workspaceId &&
          role.builtInRole === 'OWNER' &&
          role.archivedAt === null,
      )
      .map((role) => role.id),
  );
  if (ownerRoleIds.size === 0) return 0;

  const activeUsersById = new Map(
    params.users
      .filter(
        (user) =>
          user.status === 'ACTIVE' &&
          user.workspaceId === params.workspaceId &&
          user.id !== params.excludingUserId,
      )
      .map((user) => [user.id, user] as const),
  );

  return params.assignments.filter(
    (assignment) =>
      assignment.workspaceId === params.workspaceId &&
      ownerRoleIds.has(assignment.roleId) &&
      activeUsersById.has(assignment.userId),
  ).length;
}
