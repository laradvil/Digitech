import { Injectable } from '@angular/core';
import {
  evaluateUserPermissions,
  missingSubsetPermissions,
} from '@lib/console-domain';
import {
  parseOrThrow,
  RepoRequestOptions,
  RepositoryError,
} from '@lib/shared-data-access';
import {
  ACCESS_PERMISSION_SPECS,
  AccessGrant,
  AccessGrantSchema,
  AccessPermission,
  AccessRole,
  AccessRoleSchema,
  CreateCustomRoleInput,
  CreateCustomRoleInputSchema,
  Id,
  UpdateCustomRoleInput,
  UpdateCustomRoleInputSchema,
  UpdateRoleGrantsInput,
  UpdateRoleGrantsInputSchema,
  User,
  UserRoleAssignment,
  WorkspaceId,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { AccessControlRepo } from '../../repos/access-control.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockAccessControlRepo
  extends MockBase
  implements AccessControlRepo
{
  listRoles(
    workspaceId: WorkspaceId,
    opts?: RepoRequestOptions,
  ): Promise<AccessRole[]> {
    return this.respondInPromise(() => {
      const actor = this.requireAccessOrUsersViewer(workspaceId);
      return ObjectUtil.copy(
        this.db.accessRoles.filter((role) => {
          if (role.workspaceId === workspaceId) return true;
          return actor.role === 'ADMIN' && role.workspaceId === null;
        }),
      );
    }, opts?.signal);
  }

  createCustomRole(input: CreateCustomRoleInput): Promise<AccessRole> {
    return this.respondInPromise(() => {
      const validated = parseOrThrow(CreateCustomRoleInputSchema, input);
      const actor = this.requireAccessManager(validated.workspaceId);

      const duplicate = this.db.accessRoles.some(
        (role) =>
          role.workspaceId === validated.workspaceId &&
          role.archivedAt === null &&
          role.name.toLowerCase() === validated.name.toLowerCase(),
      );
      if (duplicate) {
        throw new RepositoryError(
          'CONFLICT',
          'A role with that name already exists in this workspace.',
        );
      }

      const uniquePermissions = [...new Set(validated.permissions)];
      this.assertPrivilegeSubset(actor, uniquePermissions);

      const nowIso = this.db.storeContext.now();
      const role = AccessRoleSchema.parse({
        id: this.db.storeContext.nextId('role'),
        workspaceId: validated.workspaceId,
        name: validated.name,
        description: validated.description ?? null,
        builtInRole: null,
        isLocked: false,
        archivedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const grants = uniquePermissions.map((permission) => {
        const spec = ACCESS_PERMISSION_SPECS[permission];
        return AccessGrantSchema.parse({
          id: `${role.id}:${permission}`,
          workspaceId: validated.workspaceId,
          roleId: role.id,
          permission,
          resource: spec.resource,
          action: spec.action,
          effect: 'ALLOW',
          createdAt: nowIso,
        });
      });

      this.db.accessRoles.push(role);
      this.db.accessGrants.push(...grants);
      this.db.storeContext.persist();

      this.db.recordAuditEvent({
        workspaceId: validated.workspaceId,
        actorId: actor.id,
        action: 'ROLE_CREATED',
        targetType: 'ROLE',
        targetId: role.id,
        summary: `Created custom role ${role.name}.`,
      });
      if (grants.length > 0) {
        this.db.recordAuditEvent({
          workspaceId: validated.workspaceId,
          actorId: actor.id,
          action: 'ROLE_GRANTS_UPDATED',
          targetType: 'GRANT',
          targetId: role.id,
          summary: `Set ${grants.length} grant(s) for ${role.name}.`,
        });
      }

      return ObjectUtil.copy(role);
    });
  }

  updateCustomRole(
    roleId: Id,
    input: UpdateCustomRoleInput,
  ): Promise<AccessRole> {
    return this.respondInPromise(() => {
      const validated = parseOrThrow(UpdateCustomRoleInputSchema, input);
      const role = this.db.storeContext.must(
        this.db.accessRoles,
        roleId,
        'Role',
      );
      this.assertMutableCustomRole(role);
      const actor = this.requireAccessManager(role.workspaceId);

      if (
        validated.name &&
        this.db.accessRoles.some(
          (other) =>
            other.id !== roleId &&
            other.workspaceId === role.workspaceId &&
            other.archivedAt === null &&
            other.name.toLowerCase() === validated.name?.toLowerCase(),
        )
      ) {
        throw new RepositoryError(
          'CONFLICT',
          'A role with that name already exists in this workspace.',
        );
      }

      const updated = AccessRoleSchema.parse({
        ...role,
        ...validated,
        updatedAt: this.db.storeContext.now(),
      });
      this.db.accessRoles = this.db.accessRoles.map((entry) =>
        entry.id === roleId ? updated : entry,
      );
      this.db.storeContext.persist();

      this.db.recordAuditEvent({
        workspaceId: updated.workspaceId,
        actorId: actor.id,
        action: 'ROLE_UPDATED',
        targetType: 'ROLE',
        targetId: updated.id,
        summary: `Updated custom role ${updated.name}.`,
      });

      return ObjectUtil.copy(updated);
    });
  }

  archiveCustomRole(roleId: Id): Promise<AccessRole> {
    return this.respondInPromise(() => {
      const role = this.db.storeContext.must(
        this.db.accessRoles,
        roleId,
        'Role',
      );
      this.assertMutableCustomRole(role);
      const actor = this.requireAccessManager(role.workspaceId);

      const inUse = this.db.userRoleAssignments.some(
        (assignment) => assignment.roleId === roleId,
      );
      if (inUse) {
        throw new RepositoryError(
          'CONFLICT',
          'Reassign all users holding this role before archiving it.',
        );
      }

      const nowIso = this.db.storeContext.now();
      const archived = AccessRoleSchema.parse({
        ...role,
        archivedAt: nowIso,
        updatedAt: nowIso,
      });
      this.db.accessRoles = this.db.accessRoles.map((entry) =>
        entry.id === roleId ? archived : entry,
      );
      this.db.storeContext.persist();

      this.db.recordAuditEvent({
        workspaceId: archived.workspaceId,
        actorId: actor.id,
        action: 'ROLE_ARCHIVED',
        targetType: 'ROLE',
        targetId: archived.id,
        summary: `Archived custom role ${archived.name}.`,
      });

      return ObjectUtil.copy(archived);
    });
  }

  listGrantsForRole(
    roleId: Id,
    opts?: RepoRequestOptions,
  ): Promise<AccessGrant[]> {
    return this.respondInPromise(() => {
      const role = this.db.storeContext.must(
        this.db.accessRoles,
        roleId,
        'Role',
      );
      this.requireAccessOrUsersViewer(role.workspaceId);
      return ObjectUtil.copy(
        this.db.accessGrants.filter((grant) => grant.roleId === roleId),
      );
    }, opts?.signal);
  }

  updateRoleGrants(
    roleId: Id,
    input: UpdateRoleGrantsInput,
  ): Promise<AccessGrant[]> {
    return this.respondInPromise(() => {
      const validated = parseOrThrow(UpdateRoleGrantsInputSchema, input);
      const role = this.db.storeContext.must(
        this.db.accessRoles,
        roleId,
        'Role',
      );
      this.assertMutableCustomRole(role);
      const actor = this.requireAccessManager(role.workspaceId);

      const uniquePermissions = [...new Set(validated.permissions)];
      this.assertPrivilegeSubset(actor, uniquePermissions);

      const nowIso = this.db.storeContext.now();
      const nextGrants = uniquePermissions.map((permission) => {
        const spec = ACCESS_PERMISSION_SPECS[permission];
        return AccessGrantSchema.parse({
          id: `${role.id}:${permission}`,
          workspaceId: role.workspaceId,
          roleId: role.id,
          permission,
          resource: spec.resource,
          action: spec.action,
          effect: 'ALLOW',
          createdAt: nowIso,
        });
      });

      this.db.accessGrants = [
        ...this.db.accessGrants.filter((grant) => grant.roleId !== roleId),
        ...nextGrants,
      ];
      this.db.storeContext.persist();

      this.db.recordAuditEvent({
        workspaceId: role.workspaceId,
        actorId: actor.id,
        action: 'ROLE_GRANTS_UPDATED',
        targetType: 'GRANT',
        targetId: role.id,
        summary: `Updated grants on ${role.name} (${nextGrants.length} permission(s)).`,
      });

      void this.auth.revalidateSession();
      return ObjectUtil.copy(nextGrants);
    });
  }

  getUserRoleAssignment(
    userId: Id,
    workspaceId: WorkspaceId | null,
    opts?: RepoRequestOptions,
  ): Promise<UserRoleAssignment | null> {
    return this.respondInPromise(() => {
      const actor = this.db.storeContext.requireUser(this.actor);
      if (actor.id !== userId) {
        this.requireAccessOrUsersViewer(workspaceId);
      } else if (actor.role === 'ADMIN' && workspaceId !== null) {
        this.db.storeContext.requireWorkspaceMatch(actor, workspaceId);
      }
      const found = this.db.userRoleAssignments.find(
        (assignment) =>
          assignment.userId === userId &&
          assignment.workspaceId === workspaceId,
      );
      return found ? ObjectUtil.copy(found) : null;
    }, opts?.signal);
  }

  getEffectivePermissions(
    userId: Id,
    workspaceId: WorkspaceId | null,
    opts?: RepoRequestOptions,
  ): Promise<readonly AccessPermission[]> {
    return this.respondInPromise(() => {
      const actor = this.db.storeContext.requireUser(this.actor);
      if (actor.id !== userId) {
        this.requireAccessOrUsersViewer(workspaceId);
      }
      const target = this.db.users.find((user) => user.id === userId) ?? null;
      if (!target) return [];
      const resolvedWorkspaceId =
        workspaceId ?? this.db.storeContext.resolveActorWorkspaceId(target);
      const permissions = evaluateUserPermissions(
        target,
        this.db.storeContext.snapshotForActor(target, resolvedWorkspaceId),
      );
      return [...permissions];
    }, opts?.signal);
  }

  private requireAccessManager(workspaceId: WorkspaceId | null): User {
    return this.db.storeContext.requirePermission(
      this.actor,
      'access:manage',
      'Access administration is restricted to authorized administrators.',
      workspaceId,
    );
  }

  private requireAccessOrUsersViewer(workspaceId: WorkspaceId | null): User {
    const actor = this.db.storeContext.requireUser(this.actor);
    if (workspaceId === null && actor.role !== 'ADMIN') {
      throw new RepositoryError(
        'FORBIDDEN',
        'Only global ADMIN users can inspect global roles.',
      );
    }
    const targetWorkspaceId =
      workspaceId ?? this.db.storeContext.resolveActorWorkspaceId(actor);
    const hasAccess =
      this.db.hasPermission(actor, 'access:manage', targetWorkspaceId) ||
      this.db.hasPermission(actor, 'users:manage', targetWorkspaceId);
    if (!hasAccess) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Access information is restricted to authorized administrators.',
      );
    }
    return actor;
  }

  private assertMutableCustomRole(role: AccessRole): void {
    if (role.isLocked || role.builtInRole !== null) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Built-in roles (ADMIN, OWNER, CASHIER) are locked and cannot be modified.',
      );
    }
    if (role.archivedAt !== null) {
      throw new RepositoryError(
        'CONFLICT',
        'Archived roles cannot be modified.',
      );
    }
  }

  private assertPrivilegeSubset(
    actor: User,
    requestedPermissions: readonly AccessPermission[],
  ): void {
    const actorPermissions = this.db.evaluatePermissions(actor);
    const disallowed = missingSubsetPermissions(
      actorPermissions,
      requestedPermissions,
    );
    if (disallowed.length > 0) {
      throw new RepositoryError(
        'FORBIDDEN',
        `Cannot assign permissions outside your authority: ${disallowed.join(', ')}`,
      );
    }
  }
}
