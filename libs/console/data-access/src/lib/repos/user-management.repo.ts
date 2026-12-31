import type {
  ActivationProofMetadata,
  AssignUserRoleInput,
  CreateUserInput,
  Id,
  UpdateUserInput,
  User,
  UserListQuery,
  UserRoleAssignment,
} from '@console/domain';

import type { RepoRequestOptions } from '../models/repo-options';

export interface IssuedActivationResult {
  /** One-time plaintext activation code shown once to the issuing ADMIN/OWNER. */
  readonly activationCode: string;
  readonly activationProof: ActivationProofMetadata;
}

export interface ProvisionedUserResult {
  readonly user: User;
  readonly activationCode: string;
  readonly activationProof: ActivationProofMetadata;
}

export abstract class UserManagementRepo {
  abstract list(
    query?: UserListQuery,
    opts?: RepoRequestOptions,
  ): Promise<User[]>;
  abstract getById(id: Id, opts?: RepoRequestOptions): Promise<User>;
  abstract createPendingUser(
    input: CreateUserInput,
  ): Promise<ProvisionedUserResult>;
  abstract updateProfile(id: Id, input: UpdateUserInput): Promise<User>;
  abstract suspend(id: Id, reason?: string): Promise<User>;
  abstract reactivate(id: Id): Promise<User>;
  abstract assignRole(input: AssignUserRoleInput): Promise<UserRoleAssignment>;
  abstract reissueActivationCode(userId: Id): Promise<IssuedActivationResult>;
  abstract revokeActivationCode(userId: Id): Promise<void>;
  /** Clears password enrollment into PENDING_ACTIVATION and issues a fresh 24h code. */
  abstract initiatePasswordReset(userId: Id): Promise<IssuedActivationResult>;
}
