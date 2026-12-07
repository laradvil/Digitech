import type {
  AccessGrant,
  AccessPermission,
  AccessRole,
  Id,
  User,
  UserRoleAssignment,
  WorkspaceId,
} from '@lib/shared-domain';
import {
  ACCESS_PERMISSION_SPECS,
  LANDING_ROUTE_CAPABILITY_ORDER,
} from '@lib/shared-domain';

import { ConsoleCapability, toAccessPermission } from './access-policy';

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
  return '/lock';
}

export function missingSubsetPermissions(
  actorPermissions: ReadonlySet<AccessPermission>,
  requestedPermissions: readonly AccessPermission[],
): AccessPermission[] {
  return requestedPermissions.filter(
    (permission) => !actorPermissions.has(permission),
  );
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
