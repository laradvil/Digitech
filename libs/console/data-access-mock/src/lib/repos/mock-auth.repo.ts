import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import {
  AuthRepo,
  AuthSessionResult,
  PasswordCooldownState,
  SessionInvalidationReason,
  parseOrThrowRepoError,
  RepoError,
  TabletUser,
} from '@console/data-access';
import { evaluateUserPermissions } from '@console/domain';
import {
  AccountIdentifier,
  ActivateAccountInput,
  ActivateAccountInputSchema,
  DEFAULT_WORKSPACE_ID,
  Id,
  PASSWORD_COOLDOWN_MINUTES,
  PasswordCredentialMetadataSchema,
  PasswordInput,
  PasswordInputSchema,
  PasswordSignInInput,
  PasswordSignInInputSchema,
  UnlockSessionInput,
  UnlockSessionInputSchema,
  User,
  WorkspaceId,
} from '@console/domain';
import { ObjectUtil } from '@shared/utils';
import { z } from 'zod';

import { MOCK_DATA_OPTIONS } from '../mock-data-options';
import { MOCK_DATABASE } from '../mock-database';
import {
  generateSaltHex,
  hashSecretPbkdf2,
  verifySecretPbkdf2,
} from '../utils/crypto-hash';

const PBKDF2_ITERATIONS = 100_000;
const STORAGE_KEY = 'console.mockUser';
const LOCK_STATE_STORAGE_KEY = 'console.mockUser.lockState.v1';
const TABLET_USERS_STORAGE_KEY = 'console.tabletUsers.v1';
const TABLET_USERS_MAX = 10;
const StoredTabletUserSchema = z.object({
  id: z.string().min(1),
  handle: z.string().trim().lowercase().min(2).max(32),
  displayName: z.string().trim().min(1).max(64),
  avatarUrl: z.url().nullable(),
});
const StoredTabletUsersSchema = z.array(StoredTabletUserSchema);
const StoredLockStateSchema = z.enum(['locked', 'unlocked']);
const GENERIC_AUTH_FAILURE = 'Invalid credentials or inactive account.';
const GENERIC_ACTIVATION_FAILURE =
  'Invalid activation code or account is not eligible for activation.';

@Injectable()
export class MockAuthRepo extends AuthRepo {
  private readonly db = inject(MOCK_DATABASE);
  private readonly options = inject(MOCK_DATA_OPTIONS);
  private readonly user = signal<User | null>(null);
  private readonly tablet = signal<readonly TabletUser[]>(
    this.readTabletUsers(),
  );
  private readonly reauthenticationRequired = signal(false);
  private readonly revision = signal(0);
  private readonly selectedWorkspace = signal<WorkspaceId | null>(null);

  readonly currentUser: Signal<User | null> = this.user.asReadonly();
  readonly tabletUsers: Signal<readonly TabletUser[]> =
    this.tablet.asReadonly();
  readonly requiresReauthentication: Signal<boolean> =
    this.reauthenticationRequired.asReadonly();
  readonly activeWorkspaceId: Signal<WorkspaceId | null> = computed(() => {
    const active = this.user();
    if (!active) return null;
    return active.role === 'ADMIN'
      ? (this.selectedWorkspace() ?? DEFAULT_WORKSPACE_ID)
      : active.workspaceId;
  });
  readonly sessionRevision: Signal<number> = this.revision.asReadonly();

  constructor() {
    super();
    // Restore the mock session's last screen-lock state. Older ID-only
    // records have no lock-state key and migrate as unlocked.
    const storedId = this.readStored();
    const startId = storedId ?? this.options.initialUserId;
    if (startId) {
      try {
        const candidate = this.db.getUser(startId);
        const workspaceId =
          candidate.status === 'ACTIVE'
            ? this.db.storeContext.resolveActorWorkspaceId(candidate)
            : null;
        const hasPermissions =
          workspaceId !== null &&
          evaluateUserPermissions(
            candidate,
            this.db.storeContext.snapshotForActor(candidate, workspaceId),
          ).size > 0;
        if (candidate.status === 'ACTIVE' && hasPermissions) {
          this.user.set(candidate);
          this.rememberTabletUser(candidate);
          this.reauthenticationRequired.set(
            storedId !== null && this.readStoredLockState() === 'locked',
          );
        } else {
          this.persist('', false);
        }
      } catch {
        this.persist('', false); // the stored id no longer exists in the seed
      }
    }
  }

  async signOut(): Promise<void> {
    this.user.set(null);
    this.reauthenticationRequired.set(false);
    this.revision.update((value) => value + 1);
    this.persist('', false);
  }

  async selectWorkspace(workspaceId: WorkspaceId): Promise<void> {
    const active = await this.revalidateSession();
    if (!active || active.role !== 'ADMIN') {
      throw new RepoError(
        'FORBIDDEN',
        'Only global ADMIN can select a workspace.',
      );
    }
    if (!this.db.workspaces.some((workspace) => workspace.id === workspaceId)) {
      throw new RepoError('NOT_FOUND', 'Workspace not found.');
    }
    this.selectedWorkspace.set(workspaceId);
    this.db.storeContext.setActiveWorkspace(workspaceId);
    this.revision.update((value) => value + 1);
  }

  async signIn(_userId: Id): Promise<void> {
    throw new RepoError(
      'FORBIDDEN',
      'Password verification is required for authentication.',
    );
  }

  async signInWithPassword(
    input: PasswordSignInInput,
  ): Promise<AuthSessionResult> {
    const validated = parseOrThrowRepoError(PasswordSignInInputSchema, input);
    const user = this.findByIdentifier(validated.identifier);
    if (!user || user.status !== 'ACTIVE') {
      throw new RepoError('UNAUTHENTICATED', GENERIC_AUTH_FAILURE);
    }

    const cred = this.db.passwordCredentials.find((c) => c.userId === user.id);
    if (!cred) {
      throw new RepoError('UNAUTHENTICATED', GENERIC_AUTH_FAILURE);
    }

    const nowDate = this.db.storeContext.nowDate();
    if (this.isCooldownActive(cred.cooldownUntil, nowDate)) {
      throw new RepoError(
        'FORBIDDEN',
        `Too many failed password attempts. Try again after ${PASSWORD_COOLDOWN_MINUTES} minutes.`,
      );
    }

    const valid = await verifySecretPbkdf2(
      validated.password,
      cred.salt,
      cred.hash,
      cred.iterations,
    );
    if (!valid) {
      this.recordFailedPasswordAttempt(cred.userId, nowDate);
      throw new RepoError('UNAUTHENTICATED', GENERIC_AUTH_FAILURE);
    }

    const workspaceId = this.db.storeContext.resolveActorWorkspaceId(user);
    const permissions = evaluateUserPermissions(
      user,
      this.db.storeContext.snapshotForActor(user, workspaceId),
    );
    if (permissions.size === 0) {
      throw new RepoError('UNAUTHENTICATED', GENERIC_AUTH_FAILURE);
    }

    this.resetPasswordAttempts(cred.userId);
    this.setActiveUser(user.id);
    return {
      user: ObjectUtil.copy(user),
      workspaceId,
    };
  }

  async activateWithPassword(
    input: ActivateAccountInput,
  ): Promise<AuthSessionResult> {
    const validated = parseOrThrowRepoError(ActivateAccountInputSchema, input);
    const user = this.findByIdentifier(validated.identifier);
    if (!user || user.status !== 'PENDING_ACTIVATION') {
      throw new RepoError('UNAUTHENTICATED', GENERIC_ACTIVATION_FAILURE);
    }

    const nowDate = this.db.storeContext.nowDate();
    const nowIso = this.db.storeContext.now();
    const candidates = this.db.activationProofs.filter(
      (proof) =>
        proof.userId === user.id &&
        proof.usedAt === null &&
        proof.revokedAt === null &&
        Date.parse(proof.expiresAt) > nowDate.getTime(),
    );

    let matchedProofId: Id | null = null;
    for (const proof of candidates) {
      const ok = await verifySecretPbkdf2(
        validated.activationCode,
        proof.salt,
        proof.codeHash,
        PBKDF2_ITERATIONS,
      );
      if (ok) {
        matchedProofId = proof.id;
        break;
      }
    }

    if (!matchedProofId) {
      throw new RepoError('UNAUTHENTICATED', GENERIC_ACTIVATION_FAILURE);
    }

    const salt = generateSaltHex();
    const hash = await hashSecretPbkdf2(
      validated.password,
      salt,
      PBKDF2_ITERATIONS,
    );

    this.db.completeAccountActivation({
      userId: user.id,
      proofId: matchedProofId,
      passwordCredential: this.createPasswordCredential(
        user.id,
        salt,
        hash,
        nowIso,
      ),
      activatedAt: nowIso,
    });

    const workspaceId = this.db.storeContext.resolveActorWorkspaceId(user);
    this.db.recordAuditEvent({
      workspaceId: user.role === 'ADMIN' ? null : workspaceId,
      actorId: user.id,
      action: 'USER_ACTIVATED',
      targetType: 'USER',
      targetId: user.id,
      summary: `Activated account ${user.handle} via single-use activation code.`,
    });
    this.db.recordAuditEvent({
      workspaceId: user.role === 'ADMIN' ? null : workspaceId,
      actorId: user.id,
      action: 'PASSWORD_ENROLLED',
      targetType: 'USER',
      targetId: user.id,
      summary: `Enrolled password for ${user.handle}.`,
    });

    const activatedUser = this.db.getUser(user.id);
    this.setActiveUser(activatedUser.id);
    return {
      user: activatedUser,
      workspaceId,
    };
  }

  async reauthenticateWithPassword(input: UnlockSessionInput): Promise<void> {
    const validated = parseOrThrowRepoError(UnlockSessionInputSchema, input);
    const active = await this.revalidateSession();
    if (!active) {
      throw new RepoError(
        'UNAUTHENTICATED',
        'Session is no longer active. Sign in again.',
      );
    }

    const cred = this.db.passwordCredentials.find(
      (c) => c.userId === active.id,
    );
    if (!cred) {
      await this.invalidateSession('PASSWORD_RESET');
      throw new RepoError(
        'UNAUTHENTICATED',
        'Password enrollment is required. Sign in again.',
      );
    }

    const nowDate = this.db.storeContext.nowDate();
    if (this.isCooldownActive(cred.cooldownUntil, nowDate)) {
      throw new RepoError(
        'FORBIDDEN',
        `Too many failed password attempts. Try again after ${PASSWORD_COOLDOWN_MINUTES} minutes.`,
      );
    }

    const valid = await verifySecretPbkdf2(
      validated.password,
      cred.salt,
      cred.hash,
      cred.iterations,
    );
    if (!valid) {
      this.recordFailedPasswordAttempt(active.id, nowDate);
      throw new RepoError('UNAUTHENTICATED', 'Incorrect password.');
    }

    this.resetPasswordAttempts(active.id);
    this.reauthenticationRequired.set(false);
    this.persist(active.id, false);
    this.refresh();
  }

  requireReauthentication(): void {
    const active = this.user();
    if (!active) return;
    this.reauthenticationRequired.set(true);
    this.revision.update((value) => value + 1);
    this.persist(active.id, true);
  }

  async enrollPassword(password: PasswordInput): Promise<void> {
    const validatedPassword = parseOrThrowRepoError(
      PasswordInputSchema,
      password,
    );
    const active = await this.revalidateSession();
    if (!active) {
      throw new RepoError(
        'UNAUTHENTICATED',
        'Sign in with an active account to update your password.',
      );
    }

    const nowIso = this.db.storeContext.now();
    const salt = generateSaltHex();
    const hash = await hashSecretPbkdf2(
      validatedPassword,
      salt,
      PBKDF2_ITERATIONS,
    );
    this.upsertPasswordCredential(active.id, salt, hash, nowIso);
    this.db.recordAuditEvent({
      workspaceId:
        active.role === 'ADMIN'
          ? null
          : this.db.storeContext.resolveActorWorkspaceId(active),
      actorId: active.id,
      action: 'PASSWORD_ENROLLED',
      targetType: 'USER',
      targetId: active.id,
      summary: `Updated password for ${active.handle}.`,
    });
  }

  async getPasswordCooldownState(
    identifier?: AccountIdentifier,
  ): Promise<PasswordCooldownState> {
    const active = this.user();
    const target = active
      ? active
      : identifier
        ? this.findByIdentifier(identifier)
        : null;
    if (!target) {
      return {
        failedAttempts: 0,
        cooldownUntil: null,
        isLockedOut: false,
      };
    }
    const cred = this.db.passwordCredentials.find(
      (c) => c.userId === target.id,
    );
    if (!cred) {
      return {
        failedAttempts: 0,
        cooldownUntil: null,
        isLockedOut: false,
      };
    }
    const isLockedOut = this.isCooldownActive(
      cred.cooldownUntil,
      this.db.storeContext.nowDate(),
    );
    return {
      failedAttempts: cred.failedAttempts,
      cooldownUntil: isLockedOut ? cred.cooldownUntil : null,
      isLockedOut,
    };
  }

  async invalidateSession(
    _reason: SessionInvalidationReason = 'MANUAL',
  ): Promise<void> {
    this.user.set(null);
    this.reauthenticationRequired.set(false);
    this.revision.update((value) => value + 1);
    this.persist('', false);
  }

  async revalidateSession(): Promise<User | null> {
    const current = this.user();
    if (!current) return null;
    try {
      const fresh = this.db.getUser(current.id);
      if (fresh.status !== 'ACTIVE') {
        await this.invalidateSession(
          fresh.status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'PASSWORD_RESET',
        );
        return null;
      }
      const workspaceId = this.db.storeContext.resolveActorWorkspaceId(fresh);
      const permissions = evaluateUserPermissions(
        fresh,
        this.db.storeContext.snapshotForActor(fresh, workspaceId),
      );
      if (permissions.size === 0) {
        await this.invalidateSession('MEMBERSHIP_REVOKED');
        return null;
      }
      this.user.set(fresh);
      this.revision.update((value) => value + 1);
      return fresh;
    } catch {
      await this.invalidateSession('MEMBERSHIP_REVOKED');
      return null;
    }
  }

  /** @deprecated Public self-service provisioning is disabled in Phase 10F. */
  async signUp(_handle: string): Promise<User> {
    throw new RepoError(
      'FORBIDDEN',
      'Accounts must be provisioned through the authorized Users workflow.',
    );
  }

  // Mock only (not part of the AuthRepository contract) ----------------------

  private setActiveUser(userId: Id): void {
    const user = this.db.getUser(userId);
    this.user.set(user);
    this.rememberTabletUser(user);
    if (user.role === 'ADMIN' && !this.selectedWorkspace()) {
      this.selectedWorkspace.set(DEFAULT_WORKSPACE_ID);
      this.db.storeContext.setActiveWorkspace(DEFAULT_WORKSPACE_ID);
    }
    this.reauthenticationRequired.set(false);
    this.revision.update((value) => value + 1);
    this.persist(userId, false);
  }

  private readTabletUsers(): TabletUser[] {
    if (!this.options.persistUser) return [];
    try {
      const raw = globalThis.localStorage?.getItem(TABLET_USERS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = StoredTabletUsersSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : [];
    } catch {
      return [];
    }
  }

  private rememberTabletUser(user: User): void {
    const entry: TabletUser = {
      id: user.id,
      handle: user.handle,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl ?? null,
    };
    const next = [
      entry,
      ...this.tablet().filter((known) => known.id !== entry.id),
    ].slice(0, TABLET_USERS_MAX);
    this.tablet.set(next);
    if (!this.options.persistUser) return;
    try {
      globalThis.localStorage?.setItem(
        TABLET_USERS_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Keep the in-memory tablet list usable without browser storage.
    }
  }

  private readStored(): string | null {
    if (!this.options.persistUser) return null;
    try {
      return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  }

  private readStoredLockState(): z.infer<typeof StoredLockStateSchema> {
    if (!this.options.persistUser) return 'unlocked';
    try {
      const value = globalThis.localStorage?.getItem(LOCK_STATE_STORAGE_KEY);
      const parsed = StoredLockStateSchema.safeParse(value);
      return parsed.success ? parsed.data : 'unlocked';
    } catch {
      return 'unlocked';
    }
  }

  private persist(value: string, locked: boolean): void {
    if (!this.options.persistUser) return;
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, value);
      if (value) {
        globalThis.localStorage?.setItem(
          LOCK_STATE_STORAGE_KEY,
          locked ? 'locked' : 'unlocked',
        );
      } else {
        globalThis.localStorage?.removeItem(LOCK_STATE_STORAGE_KEY);
      }
    } catch {
      // Keep the in-memory session usable when browser storage is unavailable.
    }
  }

  /** Re-read the signed-in user after their profile or access policy changed. */
  refresh(): void {
    const current = this.user();
    if (current) {
      this.user.set(this.db.getUser(current.id));
      this.revision.update((value) => value + 1);
    }
  }

  mockUsers(): User[] {
    return ObjectUtil.copy(this.db.users);
  }

  private findByIdentifier(identifier: string): User | null {
    const normalized = identifier.trim().toLowerCase();
    return (
      this.db.users.find(
        (u) =>
          u.handle.toLowerCase() === normalized ||
          u.email.toLowerCase() === normalized,
      ) ?? null
    );
  }

  private isCooldownActive(cooldownUntil: string | null, now: Date): boolean {
    return cooldownUntil !== null && Date.parse(cooldownUntil) > now.getTime();
  }

  private recordFailedPasswordAttempt(userId: Id, now: Date): void {
    this.db.recordFailedPasswordAttempt(
      userId,
      now,
      this.db.storeContext.now(),
    );
  }

  private resetPasswordAttempts(userId: Id): void {
    this.db.resetPasswordAttempts(userId, this.db.storeContext.now());
  }

  private upsertPasswordCredential(
    userId: Id,
    salt: string,
    hash: string,
    nowIso: string,
  ): void {
    this.db.upsertPasswordCredentialRecord(
      this.createPasswordCredential(userId, salt, hash, nowIso),
    );
  }

  private createPasswordCredential(
    userId: Id,
    salt: string,
    hash: string,
    nowIso: string,
  ) {
    const existing = this.db.passwordCredentials.find(
      (c) => c.userId === userId,
    );
    return PasswordCredentialMetadataSchema.parse({
      userId,
      algorithm: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt,
      hash,
      failedAttempts: 0,
      cooldownUntil: null,
      enrolledAt: existing?.enrolledAt ?? nowIso,
      updatedAt: nowIso,
    });
  }
}
