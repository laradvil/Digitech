import { Injectable } from '@angular/core';
import {
  WorkspaceRepo,
  CreateWorkspaceSetupInput,
  RepoError,
} from '@lib/console-data-access';
import {
  createBuiltInRolesAndGrantsSeed,
  createUserRoleAssignmentSeed,
} from '@lib/console-domain';
import {
  ACTIVATION_CODE_TTL_HOURS,
  ActivationProofMetadataSchema,
  UserSchema,
  Workspace,
  WorkspaceId,
  WorkspaceSchema,
} from '@lib/console-domain';
import { ObjectUtil } from '@lib/shared-utils';

import {
  generateActivationCode,
  generateSaltHex,
  hashSecretPbkdf2,
} from '../utils/crypto-hash';
import { MockBaseRepo } from './mock-base.repo';

const ITERATIONS = 100_000;

@Injectable()
export class MockWorkspaceRepo extends MockBaseRepo implements WorkspaceRepo {
  list(): Promise<Workspace[]> {
    return this.respondInPromise(() => {
      this.requireAdmin();
      return ObjectUtil.copy(this.db.workspaces);
    });
  }

  async createSetup(input: CreateWorkspaceSetupInput) {
    await this.respondInPromise(() => this.requireAdmin());
    const name = input.name.trim();
    const slug = input.slug.trim().toLowerCase();
    if (this.db.workspaces.some((w) => w.slug === slug))
      throw new RepoError('CONFLICT', 'Workspace slug already exists.');
    if (
      this.db.users.some(
        (u) =>
          u.handle.toLowerCase() === input.owner.handle.trim().toLowerCase() ||
          u.email.toLowerCase() === input.owner.email.trim().toLowerCase(),
      )
    )
      throw new RepoError('CONFLICT', 'Owner handle or email already exists.');
    const now = this.db.storeContext.now();
    const workspace = WorkspaceSchema.parse({
      id: this.db.storeContext.nextId('ws'),
      name,
      slug,
      status: 'SETUP_PENDING',
      createdAt: now,
      updatedAt: now,
    });
    const owner = UserSchema.parse({
      id: this.db.storeContext.nextId('u'),
      handle: input.owner.handle,
      displayName: input.owner.displayName,
      email: input.owner.email,
      role: 'OWNER',
      status: 'PENDING_ACTIVATION',
      workspaceId: workspace.id,
      avatarUrl: null,
      bio: null,
      createdAt: now,
    });
    const seededAccess = createBuiltInRolesAndGrantsSeed(workspace.id, now);
    const roles = seededAccess.roles.filter(
      (role) => role.workspaceId !== null,
    );
    const grants = seededAccess.grants.filter(
      (grant) => grant.workspaceId !== null,
    );
    const code = generateActivationCode();
    const salt = generateSaltHex();
    const codeHash = await hashSecretPbkdf2(code, salt, ITERATIONS);
    const actor = this.requireAdmin();
    const activationProof = ActivationProofMetadataSchema.parse({
      id: this.db.storeContext.nextId('act'),
      userId: owner.id,
      workspaceId: workspace.id,
      salt,
      codeHash,
      issuedByUserId: actor.id,
      issuedAt: now,
      expiresAt: new Date(
        Date.parse(now) + ACTIVATION_CODE_TTL_HOURS * 3600000,
      ).toISOString(),
      usedAt: null,
      revokedAt: null,
    });
    this.db.workspaces.push(workspace);
    this.db.users.push(owner);
    this.db.accessRoles.push(...roles);
    this.db.accessGrants.push(...grants);
    this.db.userRoleAssignments.push(
      createUserRoleAssignmentSeed(owner, actor.id, now),
    );
    this.db.activationProofs.push(activationProof);
    this.db.storeContext.persist();
    return {
      workspace: ObjectUtil.copy(workspace),
      ownerHandle: owner.handle,
      activationCode: code,
    };
  }

  update(
    id: WorkspaceId,
    input: Pick<Workspace, 'name' | 'slug'>,
  ): Promise<Workspace> {
    return this.respondInPromise(() => {
      this.requireAdmin();
      const current = this.db.workspaces.find((w) => w.id === id);
      if (!current) throw new RepoError('NOT_FOUND', 'Workspace not found.');
      const slug = input.slug.trim().toLowerCase();
      if (this.db.workspaces.some((w) => w.id !== id && w.slug === slug))
        throw new RepoError('CONFLICT', 'Workspace slug already exists.');
      const updated = WorkspaceSchema.parse({
        ...current,
        name: input.name,
        slug,
        updatedAt: this.db.storeContext.now(),
      });
      this.db.workspaces = this.db.workspaces.map((w) =>
        w.id === id ? updated : w,
      );
      this.db.storeContext.persist();
      return ObjectUtil.copy(updated);
    });
  }

  async reissueOwnerActivation(workspaceId: WorkspaceId) {
    await this.respondInPromise(() => this.requireAdmin());
    const owner = this.db.users.find(
      (u) =>
        u.workspaceId === workspaceId &&
        u.role === 'OWNER' &&
        u.status === 'PENDING_ACTIVATION',
    );
    if (!owner)
      throw new RepoError('NOT_FOUND', 'Pending initial owner not found.');
    const now = this.db.storeContext.now();
    const code = generateActivationCode();
    const salt = generateSaltHex();
    const codeHash = await hashSecretPbkdf2(code, salt, ITERATIONS);
    const actor = this.requireAdmin();
    const proof = ActivationProofMetadataSchema.parse({
      id: this.db.storeContext.nextId('act'),
      userId: owner.id,
      workspaceId,
      salt,
      codeHash,
      issuedByUserId: actor.id,
      issuedAt: now,
      expiresAt: new Date(
        Date.parse(now) + ACTIVATION_CODE_TTL_HOURS * 3600000,
      ).toISOString(),
      usedAt: null,
      revokedAt: null,
    });
    this.db.activationProofs = this.db.activationProofs.map((p) =>
      p.userId === owner.id && !p.usedAt && !p.revokedAt
        ? { ...p, revokedAt: now }
        : p,
    );
    this.db.activationProofs.push(proof);
    this.db.storeContext.persist();
    return { ownerHandle: owner.handle, activationCode: code };
  }

  private requireAdmin() {
    const actor = this.db.storeContext.requireUser(this.auth.currentUser());
    if (actor.role !== 'ADMIN')
      throw new RepoError('FORBIDDEN', 'Global ADMIN access required.');
    return actor;
  }
}
