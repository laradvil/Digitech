import type {
  AccessGrant,
  AccessPermission,
  AccessRole,
  CreateCustomRoleInput,
  Id,
  UpdateCustomRoleInput,
  UpdateRoleGrantsInput,
  UserRoleAssignment,
  WorkspaceId,
} from '@lib/console-domain';

import type { RepoRequestOptions } from '../models/repo-options';

export abstract class AccessControlRepo {
  abstract listRoles(
    workspaceId: WorkspaceId,
    opts?: RepoRequestOptions,
  ): Promise<AccessRole[]>;
  abstract createCustomRole(input: CreateCustomRoleInput): Promise<AccessRole>;
  abstract updateCustomRole(
    roleId: Id,
    input: UpdateCustomRoleInput,
  ): Promise<AccessRole>;
  abstract archiveCustomRole(roleId: Id): Promise<AccessRole>;
  abstract listGrantsForRole(
    roleId: Id,
    opts?: RepoRequestOptions,
  ): Promise<AccessGrant[]>;
  abstract updateRoleGrants(
    roleId: Id,
    input: UpdateRoleGrantsInput,
  ): Promise<AccessGrant[]>;
  abstract getUserRoleAssignment(
    userId: Id,
    workspaceId: WorkspaceId | null,
    opts?: RepoRequestOptions,
  ): Promise<UserRoleAssignment | null>;
  abstract getEffectivePermissions(
    userId: Id,
    workspaceId: WorkspaceId | null,
    opts?: RepoRequestOptions,
  ): Promise<readonly AccessPermission[]>;
}
