import { Injectable } from '@angular/core';
import {
  countActiveWorkspaceOwners,
  missingSubsetPermissions,
} from '@lib/console-domain';
import { RepoRequestOptions } from '@lib/shared-data-access';
import { parseOrThrow, RepositoryError } from '@lib/shared-data-access';
import {
  ACTIVATION_CODE_TTL_HOURS,
  ActivationProofMetadata,
  ActivationProofMetadataSchema,
  AssignUserRoleInput,
  AssignUserRoleInputSchema,
  CreateUserInput,
  CreateUserInputSchema,
  DEFAULT_WORKSPACE_ID,
  Id,
  UpdateUserInput,
  UpdateUserInputSchema,
  User,
  UserListQuery,
  UserListQuerySchema,
  UserRoleAssignment,
  UserRoleAssignmentSchema,
  UserSchema,
  WorkspaceId,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import {
  IssuedActivationResult,
  ProvisionedUserResult,
  UserManagementRepo,
} from '../../repos/user-management.repo';
import {
  generateActivationCode,
  generateSaltHex,
  hashSecretPbkdf2,
} from '../crypto-hash';
import { MockBase } from '../mock-base';

const PBKDF2_ITERATIONS = 100_000;

@Injectable()
export class MockUserManagementRepo
  extends MockBase
  implements UserManagementRepo
{
  list(
    query: UserListQuery = {},
    opts?: RepoRequestOptions,
  ): Promise<User[]> {
    return this.respondInPromise(() => {
      const actor = this.requireManager();
      const validated = parseOrThrow(UserListQuerySchema, query);
      const actorWorkspaceId = this.db.storeContext.resolveActorWorkspaceId(actor);
      const targetWorkspaceId =
        actor.role === 'ADMIN'
          ? (validated.workspaceId ?? actorWorkspaceId)
          : actorWorkspaceId;

      const search = validated.search?.trim().toLowerCase() ?? '';
      return ObjectUtil.copy(
        this.db.users.filter((user) => {
          if (actor.role !== 'ADMIN' && user.role === 'ADMIN') return false;
          if (user.workspaceId !== targetWorkspaceId) {
            if (!(actor.role === 'ADMIN' && user.role === 'ADMIN' && validated.workspaceId === null)) {
              return false;
            }
          }
          if (validated.status && user.status !== validated.status) {
            return false;
          }
          if (search) {
            const hay = `${user.handle} ${user.displayName} ${user.email}`.toLowerCase();
            if (!hay.includes(search)) return false;
          }
          return true;
        }),
      );
    }, opts?.signal);
  }

  getById(id: Id, opts?: RepoRequestOptions): Promise<User> {
    return this.respondInPromise(() => {
      const actor = this.requireManager();
      const target = this.requireManagedTarget(actor, id);
      return ObjectUtil.copy(target);
    }, opts?.signal);
  }

  async createPendingUser(
    input: CreateUserInput,
  ): Promise<ProvisionedUserResult> {
    const validated = parseOrThrow(CreateUserInputSchema, input);
    const actor = this.requireManager();
    const targetWorkspaceId =
      validated.workspaceId === null
        ? null
        : (validated.workspaceId ?? this.db.storeContext.resolveActorWorkspaceId(actor));

    if (targetWorkspaceId === null && actor.role !== 'ADMIN') {
      throw new RepositoryError(
        'FORBIDDEN',
        'Only global ADMIN users can create global ADMIN accounts.',
      );
    }
    if (
      targetWorkspaceId !== null &&
      actor.role !== 'ADMIN' &&
      actor.workspaceId !== targetWorkspaceId
    ) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Cannot create users in another workspace.',
      );
    }

    const role = this.db.storeContext.must(
      this.db.accessRoles,
      validated.roleId,
      'Role',
    );
    if (role.archivedAt !== null) {
      throw new RepositoryError(
        'VALIDATION',
        'Cannot assign an archived role.',
      );
    }
    if (role.workspaceId !== targetWorkspaceId) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Role does not belong to the target user scope.',
      );
    }
    if (role.builtInRole === 'ADMIN' && actor.role !== 'ADMIN') {
      throw new RepositoryError(
        'FORBIDDEN',
        'Workspace owners cannot assign the global ADMIN role.',
      );
    }

    this.assertPrivilegeSubset(actor, role.id);

    const duplicateHandle = this.db.users.some(
      (u) => u.handle.toLowerCase() === validated.handle.toLowerCase(),
    );
    if (duplicateHandle) {
      throw new RepositoryError(
        'CONFLICT',
        'A user with that handle already exists.',
      );
    }
    const duplicateEmail = this.db.users.some(
      (u) => u.email.toLowerCase() === validated.email.toLowerCase(),
    );
    if (duplicateEmail) {
      throw new RepositoryError(
        'CONFLICT',
        'A user with that email already exists.',
      );
    }

    const nowIso = this.db.storeContext.now();
    const user = UserSchema.parse({
      id: this.db.storeContext.nextId('u'),
      handle: validated.handle,
      displayName: validated.displayName,
      email: validated.email,
      role: role.builtInRole ?? 'CASHIER',
      status: 'PENDING_ACTIVATION',
      workspaceId: targetWorkspaceId,
      avatarUrl: validated.avatarUrl ?? null,
      bio: validated.bio ?? null,
      createdAt: nowIso,
    });

    const assignment = UserRoleAssignmentSchema.parse({
      id: `ura-${user.id}`,
      workspaceId: targetWorkspaceId,
      userId: user.id,
      roleId: role.id,
      assignedByUserId: actor.id,
      assignedAt: nowIso,
      updatedAt: nowIso,
    });

    const issued = await this.createActivationProof(
      user.id,
      targetWorkspaceId,
      actor.id,
    );

    this.db.users.push(user);
    this.db.userRoleAssignments.push(assignment);
    this.db.activationProofs.push(issued.activationProof);
    this.db.storeContext.persist();

    this.db.recordAuditEvent({
      workspaceId: targetWorkspaceId,
      actorId: actor.id,
      action: 'USER_CREATED',
      targetType: 'USER',
      targetId: user.id,
      summary: `Provisioned pending user ${user.handle}.`,
    });
    this.db.recordAuditEvent({
      workspaceId: targetWorkspaceId,
      actorId: actor.id,
      action: 'USER_ROLE_ASSIGNED',
      targetType: 'MEMBERSHIP',
      targetId: user.id,
      summary: `Assigned role ${role.name} to ${user.handle}.`,
    });
    this.db.recordAuditEvent({
      workspaceId: targetWorkspaceId,
      actorId: actor.id,
      action: 'ACTIVATION_CODE_ISSUED',
      targetType: 'USER',
      targetId: user.id,
      summary: `Issued 24h activation code for ${user.handle}.`,
    });

    return {
      user: ObjectUtil.copy(user),
      activationCode: issued.activationCode,
      activationProof: ObjectUtil.copy(issued.activationProof),
    };
  }

  updateProfile(id: Id, input: UpdateUserInput): Promise<User> {
    return this.respondInPromise(() => {
      const actor = this.requireManager();
      const target = this.requireManagedTarget(actor, id);
      const validated = parseOrThrow(UpdateUserInputSchema, input);

      if (
        validated.email &&
        this.db.users.some(
          (u) =>
            u.id !== id &&
            u.email.toLowerCase() === validated.email?.toLowerCase(),
        )
      ) {
        throw new RepositoryError(
          'CONFLICT',
          'A user with that email already exists.',
        );
      }

      const updated = UserSchema.parse({
        ...target,
        ...validated,
      });
      this.replaceUser(updated);
      this.db.recordAuditEvent({
        workspaceId: updated.workspaceId,
        actorId: actor.id,
        action: 'USER_UPDATED',
        targetType: 'USER',
        targetId: updated.id,
        summary: `Updated profile details for ${updated.handle}.`,
      });
      void this.auth.revalidateSession();
      return ObjectUtil.copy(updated);
    });
  }

  suspend(id: Id, reason?: string): Promise<User> {
    return this.respondInPromise(() => {
      const actor = this.requireManager();
      if (actor.id === id) {
        throw new RepositoryError(
          'FORBIDDEN',
          'Administrators cannot suspend their own account.',
        );
      }
      const target = this.requireManagedTarget(actor, id);
      if (target.status === 'SUSPENDED') {
        return ObjectUtil.copy(target);
      }
      this.assertLastOwnerSafe(target, id);

      const updated = UserSchema.parse({
        ...target,
        status: 'SUSPENDED',
      });
      this.replaceUser(updated);
      this.db.recordAuditEvent({
        workspaceId: updated.workspaceId,
        actorId: actor.id,
        action: 'USER_SUSPENDED',
        targetType: 'USER',
        targetId: updated.id,
        summary: reason?.trim()
          ? `Suspended ${updated.handle}: ${reason.trim()}`
          : `Suspended ${updated.handle}.`,
      });
      void this.auth.revalidateSession();
      return ObjectUtil.copy(updated);
    });
  }

  reactivate(id: Id): Promise<User> {
    return this.respondInPromise(() => {
      const actor = this.requireManager();
      const target = this.requireManagedTarget(actor, id);
      const hasPin = this.db.pinCredentials.some((c) => c.userId === id);
      const nextStatus = hasPin ? 'ACTIVE' : 'PENDING_ACTIVATION';

      const updated = UserSchema.parse({
        ...target,
        status: nextStatus,
      });
      this.replaceUser(updated);
      this.db.recordAuditEvent({
        workspaceId: updated.workspaceId,
        actorId: actor.id,
        action: 'USER_REACTIVATED',
        targetType: 'USER',
        targetId: updated.id,
        summary: `Reactivated ${updated.handle} as ${nextStatus}.`,
      });
      return ObjectUtil.copy(updated);
    });
  }

  assignRole(input: AssignUserRoleInput): Promise<UserRoleAssignment> {
    return this.respondInPromise(() => {
      const validated = parseOrThrow(AssignUserRoleInputSchema, input);
      const actor = this.requireManager();
      if (validated.userId === actor.id) {
        throw new RepositoryError(
          'FORBIDDEN',
          'Administrators cannot modify their own role assignment.',
        );
      }

      const target = this.requireManagedTarget(actor, validated.userId);
      const role = this.db.storeContext.must(
        this.db.accessRoles,
        validated.roleId,
        'Role',
      );
      if (role.archivedAt !== null) {
        throw new RepositoryError(
          'VALIDATION',
          'Cannot assign an archived role.',
        );
      }
      if (
        role.workspaceId !== target.workspaceId ||
        role.workspaceId !== validated.workspaceId
      ) {
        throw new RepositoryError(
          'FORBIDDEN',
          'Role assignment workspace must match the user scope.',
        );
      }
      if (role.builtInRole === 'ADMIN' && actor.role !== 'ADMIN') {
        throw new RepositoryError(
          'FORBIDDEN',
          'Workspace owners cannot assign the global ADMIN role.',
        );
      }

      this.assertPrivilegeSubset(actor, role.id);
      if (role.builtInRole !== 'OWNER') {
        this.assertLastOwnerSafe(target, target.id);
      }

      const nowIso = this.db.storeContext.now();
      const existing = this.db.userRoleAssignments.find(
        (a) => a.userId === target.id && a.workspaceId === target.workspaceId,
      );
      const nextAssignment = UserRoleAssignmentSchema.parse({
        id: existing?.id ?? this.db.storeContext.nextId('ura'),
        workspaceId: target.workspaceId,
        userId: target.id,
        roleId: role.id,
        assignedByUserId: actor.id,
        assignedAt: existing?.assignedAt ?? nowIso,
        updatedAt: nowIso,
      });

      this.db.userRoleAssignments = existing
        ? this.db.userRoleAssignments.map((a) =>
            a.id === existing.id ? nextAssignment : a,
          )
        : [...this.db.userRoleAssignments, nextAssignment];

      const updatedUser = UserSchema.parse({
        ...target,
        role: role.builtInRole ?? 'CASHIER',
      });
      this.replaceUser(updatedUser);

      this.db.recordAuditEvent({
        workspaceId: target.workspaceId,
        actorId: actor.id,
        action: 'USER_ROLE_ASSIGNED',
        targetType: 'MEMBERSHIP',
        targetId: target.id,
        summary: `Assigned role ${role.name} to ${target.handle}.`,
      });
      void this.auth.revalidateSession();
      return ObjectUtil.copy(nextAssignment);
    });
  }

  async reissueActivationCode(userId: Id): Promise<IssuedActivationResult> {
    const actor = this.requireManager();
    const target = this.requireManagedTarget(actor, userId);
    if (target.status !== 'PENDING_ACTIVATION') {
      throw new RepositoryError(
        'CONFLICT',
        'Activation codes can only be reissued for pending accounts.',
      );
    }

    this.revokeUnusedProofs(target.id);
    const issued = await this.createActivationProof(
      target.id,
      target.workspaceId,
      actor.id,
    );
    this.db.activationProofs.push(issued.activationProof);
    this.db.storeContext.persist();

    this.db.recordAuditEvent({
      workspaceId: target.workspaceId,
      actorId: actor.id,
      action: 'ACTIVATION_CODE_REISSUED',
      targetType: 'USER',
      targetId: target.id,
      summary: `Reissued 24h activation code for ${target.handle}.`,
    });

    return {
      activationCode: issued.activationCode,
      activationProof: ObjectUtil.copy(issued.activationProof),
    };
  }

  revokeActivationCode(userId: Id): Promise<void> {
    return this.respondInPromise(() => {
      const actor = this.requireManager();
      const target = this.requireManagedTarget(actor, userId);
      this.revokeUnusedProofs(target.id);
      this.db.storeContext.persist();
      this.db.recordAuditEvent({
        workspaceId: target.workspaceId,
        actorId: actor.id,
        action: 'ACTIVATION_CODE_REVOKED',
        targetType: 'USER',
        targetId: target.id,
        summary: `Revoked pending activation codes for ${target.handle}.`,
      });
    });
  }

  async initiatePinReset(userId: Id): Promise<IssuedActivationResult> {
    const actor = this.requireManager();
    const target = this.requireManagedTarget(actor, userId);

    this.db.pinCredentials = this.db.pinCredentials.filter(
      (c) => c.userId !== target.id,
    );
    this.revokeUnusedProofs(target.id);

    const updated = UserSchema.parse({
      ...target,
      status: 'PENDING_ACTIVATION',
    });
    this.replaceUser(updated);

    const issued = await this.createActivationProof(
      target.id,
      target.workspaceId,
      actor.id,
    );
    this.db.activationProofs.push(issued.activationProof);
    this.db.storeContext.persist();

    this.db.recordAuditEvent({
      workspaceId: target.workspaceId,
      actorId: actor.id,
      action: 'PIN_RESET_INITIATED',
      targetType: 'USER',
      targetId: target.id,
      summary: `Initiated PIN reset for ${target.handle}.`,
    });
    this.db.recordAuditEvent({
      workspaceId: target.workspaceId,
      actorId: actor.id,
      action: 'ACTIVATION_CODE_ISSUED',
      targetType: 'USER',
      targetId: target.id,
      summary: `Issued PIN reset activation code for ${target.handle}.`,
    });

    await this.auth.revalidateSession();

    return {
      activationCode: issued.activationCode,
      activationProof: ObjectUtil.copy(issued.activationProof),
    };
  }

  private requireManager(): User {
    return this.db.storeContext.requirePermission(
      this.actor,
      'users:manage',
      'User management is restricted to authorized administrators.',
    );
  }

  private requireManagedTarget(actor: User, targetId: Id): User {
    const target = this.db.storeContext.must(this.db.users, targetId, 'User');
    if (target.role === 'ADMIN' && actor.role !== 'ADMIN') {
      throw new RepositoryError(
        'FORBIDDEN',
        'Workspace owners cannot manage global ADMIN accounts.',
      );
    }
    if (
      target.workspaceId !== null &&
      actor.role !== 'ADMIN' &&
      target.workspaceId !== actor.workspaceId
    ) {
      throw new RepositoryError(
        'FORBIDDEN',
        'Cross-workspace user management is forbidden.',
      );
    }
    return target;
  }

  private assertPrivilegeSubset(actor: User, roleId: Id): void {
    const actorPermissions = this.db.evaluatePermissions(actor);
    const requested = this.db.accessGrants
      .filter((grant) => grant.roleId === roleId && grant.effect === 'ALLOW')
      .map((grant) => grant.permission);
    const disallowed = missingSubsetPermissions(actorPermissions, requested);
    if (disallowed.length > 0) {
      throw new RepositoryError(
        'FORBIDDEN',
        `Cannot grant permissions outside your authority: ${disallowed.join(', ')}`,
      );
    }
  }

  private assertLastOwnerSafe(target: User, excludingUserId: Id): void {
    if (target.workspaceId === null) return;
    const remainingOwners = countActiveWorkspaceOwners({
      workspaceId: target.workspaceId,
      users: this.db.users,
      roles: this.db.accessRoles,
      assignments: this.db.userRoleAssignments,
      excludingUserId,
    });
    if (remainingOwners < 1) {
      throw new RepositoryError(
        'CONFLICT',
        'Each workspace must retain at least one active OWNER.',
      );
    }
  }

  private replaceUser(updated: User): void {
    const index = this.db.users.findIndex((u) => u.id === updated.id);
    if (index >= 0) {
      this.db.users[index] = updated;
      this.db.storeContext.persist();
    }
  }

  private revokeUnusedProofs(userId: Id): void {
    const nowIso = this.db.storeContext.now();
    this.db.activationProofs = this.db.activationProofs.map((proof) =>
      proof.userId === userId &&
      proof.usedAt === null &&
      proof.revokedAt === null
        ? { ...proof, revokedAt: nowIso }
        : proof,
    );
  }

  private async createActivationProof(
    userId: Id,
    workspaceId: WorkspaceId | null,
    issuedByUserId: Id,
  ): Promise<{
    activationCode: string;
    activationProof: ActivationProofMetadata;
  }> {
    const activationCode = generateActivationCode();
    const salt = generateSaltHex();
    const codeHash = await hashSecretPbkdf2(
      activationCode,
      salt,
      PBKDF2_ITERATIONS,
    );
    const issuedDate = this.db.storeContext.nowDate();
    const issuedAt = this.db.storeContext.now();
    const expiresAt = new Date(
      issuedDate.getTime() + ACTIVATION_CODE_TTL_HOURS * 3_600_000,
    ).toISOString();

    return {
      activationCode,
      activationProof: ActivationProofMetadataSchema.parse({
        id: this.db.storeContext.nextId('act'),
        userId,
        workspaceId: workspaceId ?? DEFAULT_WORKSPACE_ID,
        salt,
        codeHash,
        issuedByUserId,
        issuedAt,
        expiresAt,
        usedAt: null,
        revokedAt: null,
      }),
    };
  }
}
