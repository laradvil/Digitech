import { RepoError } from '@lib/console-data-access';
import type { AccessGrant, AccessRole } from '@lib/console-domain';
import { AccessGrantSchema, AccessRoleSchema } from '@lib/console-domain';

/** Owns the role/grant relationship and its collection-level invariants. */
export class MockAccessControlCollection {
  constructor(
    private roleRecords: AccessRole[],
    private grantRecords: AccessGrant[],
  ) {}

  get roles(): AccessRole[] {
    return this.roleRecords;
  }

  get grants(): AccessGrant[] {
    return this.grantRecords;
  }

  addRoleWithGrants(
    roleInput: AccessRole,
    grantInputs: readonly AccessGrant[],
  ): void {
    const role = AccessRoleSchema.parse(roleInput);
    const grants = grantInputs.map((grant) => AccessGrantSchema.parse(grant));
    if (this.roleRecords.some((current) => current.id === role.id)) {
      throw new RepoError('CONFLICT', 'Role already exists.');
    }
    this.assertGrantsMatchRole(role.id, grants);
    if (grants.some((grant) => grant.workspaceId !== role.workspaceId)) {
      throw new RepoError(
        'VALIDATION',
        'Grant workspace must match its role workspace.',
      );
    }
    this.roleRecords = [...this.roleRecords, role];
    this.grantRecords = [...this.grantRecords, ...grants];
  }

  addRolesWithGrants(
    roleInputs: readonly AccessRole[],
    grantInputs: readonly AccessGrant[],
  ): void {
    const roles = roleInputs.map((role) => AccessRoleSchema.parse(role));
    const grants = grantInputs.map((grant) => AccessGrantSchema.parse(grant));
    if (
      roles.some((role) =>
        this.roleRecords.some((current) => current.id === role.id),
      )
    ) {
      throw new RepoError('CONFLICT', 'Role already exists.');
    }
    if (
      grants.some((grant) => !roles.some((role) => role.id === grant.roleId))
    ) {
      throw new RepoError(
        'VALIDATION',
        'Grants must belong to one of the supplied roles.',
      );
    }
    const roleById = new Map(roles.map((role) => [role.id, role]));
    if (
      grants.some(
        (grant) =>
          roleById.get(grant.roleId)?.workspaceId !== grant.workspaceId,
      )
    ) {
      throw new RepoError(
        'VALIDATION',
        'Grant workspace must match its role workspace.',
      );
    }
    this.roleRecords = [...this.roleRecords, ...roles];
    this.grantRecords = [...this.grantRecords, ...grants];
  }

  updateRole(roleInput: AccessRole): AccessRole {
    const role = AccessRoleSchema.parse(roleInput);
    if (!this.roleRecords.some((entry) => entry.id === role.id)) {
      throw new RepoError('NOT_FOUND', 'Role not found.');
    }
    const previous = this.roleRecords.find((entry) => entry.id === role.id);
    if (previous?.workspaceId !== role.workspaceId) {
      throw new RepoError('VALIDATION', 'A role cannot change workspaces.');
    }
    this.roleRecords = this.roleRecords.map((entry) =>
      entry.id === role.id ? role : entry,
    );
    return role;
  }

  replaceRoleGrants(
    roleId: string,
    grantInputs: readonly AccessGrant[],
  ): AccessGrant[] {
    if (!this.roleRecords.some((role) => role.id === roleId)) {
      throw new RepoError('NOT_FOUND', 'Role not found.');
    }
    const grants = grantInputs.map((grant) => AccessGrantSchema.parse(grant));
    this.assertGrantsMatchRole(roleId, grants);
    const role = this.roleRecords.find((entry) => entry.id === roleId);
    if (grants.some((grant) => grant.workspaceId !== role?.workspaceId)) {
      throw new RepoError(
        'VALIDATION',
        'Grant workspace must match its role workspace.',
      );
    }
    this.grantRecords = [
      ...this.grantRecords.filter((grant) => grant.roleId !== roleId),
      ...grants,
    ];
    return grants;
  }

  private assertGrantsMatchRole(
    roleId: string,
    grants: readonly AccessGrant[],
  ): void {
    if (grants.some((grant) => grant.roleId !== roleId)) {
      throw new RepoError('VALIDATION', 'Grants must belong to their role.');
    }
  }
}
