import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { evaluateUserPermissions } from '@lib/console-domain';
import { parseOrThrow, RepositoryError } from '@lib/shared-data-access';
import {
  AccountIdentifier,
  ActivateAccountInput,
  ActivateAccountInputSchema,
  DEFAULT_WORKSPACE_ID,
  Id,
  PIN_COOLDOWN_MINUTES,
  PIN_MAX_FAILED_ATTEMPTS,
  PinCredentialMetadataSchema,
  PinInput,
  PinInputSchema,
  PinSignInInput,
  PinSignInInputSchema,
  UnlockSessionInput,
  UnlockSessionInputSchema,
  User,
  WorkspaceId,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';
import { z } from 'zod';

import {
  AuthRepo,
  AuthSessionResult,
  PinCooldownState,
  SessionInvalidationReason,
} from '../../repos/auth.repo';
import {
  generateSaltHex,
  hashSecretPbkdf2,
  verifySecretPbkdf2,
} from '../crypto-hash';
import { MOCK_DB } from '../database';
import { MOCK_OPTIONS } from '../mock-options';

const PBKDF2_ITERATIONS = 100_000;
const STORAGE_KEY = 'console.mockUser';
const LOCK_STATE_STORAGE_KEY = 'console.mockUser.lockState.v1';
const StoredLockStateSchema = z.enum(['locked', 'unlocked']);
const GENERIC_AUTH_FAILURE = 'Invalid credentials or inactive account.';
const GENERIC_ACTIVATION_FAILURE =
  'Invalid activation code or account is not eligible for activation.';

@Injectable()
export class MockAuthRepo extends AuthRepo {
  private readonly db = inject(MOCK_DB);
  private readonly options = inject(MOCK_OPTIONS);
  private readonly user = signal<User | null>(null);
  private readonly reauthenticationRequired = signal(false);
  private readonly revision = signal(0);
  private readonly selectedWorkspace = signal<WorkspaceId | null>(null);

  readonly currentUser: Signal<User | null> = this.user.asReadonly();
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
      throw new RepositoryError('FORBIDDEN', 'Only global ADMIN can select a workspace.');
    }
    if (!this.db.workspaces.some((workspace) => workspace.id === workspaceId)) {
      throw new RepositoryError('NOT_FOUND', 'Workspace not found.');
    }
    this.selectedWorkspace.set(workspaceId);
    this.db.storeContext.setActiveWorkspace(workspaceId);
    this.revision.update((value) => value + 1);
  }

  async signIn(_userId: Id): Promise<void> {
    throw new RepositoryError(
      'FORBIDDEN',
      'PIN verification is required for authentication.',
    );
  }

  async signInWithPin(input: PinSignInInput): Promise<AuthSessionResult> {
    const validated = parseOrThrow(PinSignInInputSchema, input);
    const user = this.findByIdentifier(validated.identifier);
    if (!user || user.status !== 'ACTIVE') {
      throw new RepositoryError('UNAUTHENTICATED', GENERIC_AUTH_FAILURE);
    }

    const cred = this.db.pinCredentials.find((c) => c.userId === user.id);
    if (!cred) {
      throw new RepositoryError('UNAUTHENTICATED', GENERIC_AUTH_FAILURE);
    }

    const nowDate = this.db.storeContext.nowDate();
    if (this.isCooldownActive(cred.cooldownUntil, nowDate)) {
      throw new RepositoryError(
        'FORBIDDEN',
        `Too many failed PIN attempts. Try again after ${PIN_COOLDOWN_MINUTES} minutes.`,
      );
    }

    const valid = await verifySecretPbkdf2(
      validated.pin,
      cred.salt,
      cred.hash,
      cred.iterations,
    );
    if (!valid) {
      this.recordFailedPinAttempt(cred.userId, nowDate);
      throw new RepositoryError('UNAUTHENTICATED', GENERIC_AUTH_FAILURE);
    }

    const workspaceId = this.db.storeContext.resolveActorWorkspaceId(user);
    const permissions = evaluateUserPermissions(
      user,
      this.db.storeContext.snapshotForActor(user, workspaceId),
    );
    if (permissions.size === 0) {
      throw new RepositoryError('UNAUTHENTICATED', GENERIC_AUTH_FAILURE);
    }

    this.resetPinAttempts(cred.userId);
    this.setActiveUser(user.id);
    return {
      user: ObjectUtil.copy(user),
      workspaceId,
    };
  }

  async activateWithPin(
    input: ActivateAccountInput,
  ): Promise<AuthSessionResult> {
    const validated = parseOrThrow(ActivateAccountInputSchema, input);
    const user = this.findByIdentifier(validated.identifier);
    if (!user || user.status !== 'PENDING_ACTIVATION') {
      throw new RepositoryError('UNAUTHENTICATED', GENERIC_ACTIVATION_FAILURE);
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
      throw new RepositoryError('UNAUTHENTICATED', GENERIC_ACTIVATION_FAILURE);
    }

    const salt = generateSaltHex();
    const hash = await hashSecretPbkdf2(
      validated.pin,
      salt,
      PBKDF2_ITERATIONS,
    );

    this.db.activationProofs = this.db.activationProofs.map((proof) =>
      proof.id === matchedProofId ? { ...proof, usedAt: nowIso } : proof,
    );
    this.upsertPinCredential(user.id, salt, hash, nowIso);
    this.updateStoredUserStatus(user.id, 'ACTIVE');
    const workspace = this.db.workspaces.find((item) => item.id === user.workspaceId);
    if (workspace?.status === 'SETUP_PENDING') {
      const updatedWorkspace = { ...workspace, status: 'READY' as const, updatedAt: nowIso };
      this.db.workspaces = this.db.workspaces.map((item) => item.id === workspace.id ? updatedWorkspace : item);
      this.db.storeContext.persist();
    }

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
      action: 'PIN_ENROLLED',
      targetType: 'USER',
      targetId: user.id,
      summary: `Enrolled 6-digit PIN for ${user.handle}.`,
    });

    const activatedUser = this.db.getUser(user.id);
    this.setActiveUser(activatedUser.id);
    return {
      user: activatedUser,
      workspaceId,
    };
  }

  async reauthenticateWithPin(input: UnlockSessionInput): Promise<void> {
    const validated = parseOrThrow(UnlockSessionInputSchema, input);
    const active = await this.revalidateSession();
    if (!active) {
      throw new RepositoryError(
        'UNAUTHENTICATED',
        'Session is no longer active. Sign in again.',
      );
    }

    const cred = this.db.pinCredentials.find((c) => c.userId === active.id);
    if (!cred) {
      await this.invalidateSession('PIN_RESET');
      throw new RepositoryError(
        'UNAUTHENTICATED',
        'PIN enrollment is required. Sign in again.',
      );
    }

    const nowDate = this.db.storeContext.nowDate();
    if (this.isCooldownActive(cred.cooldownUntil, nowDate)) {
      throw new RepositoryError(
        'FORBIDDEN',
        `Too many failed PIN attempts. Try again after ${PIN_COOLDOWN_MINUTES} minutes.`,
      );
    }

    const valid = await verifySecretPbkdf2(
      validated.pin,
      cred.salt,
      cred.hash,
      cred.iterations,
    );
    if (!valid) {
      this.recordFailedPinAttempt(active.id, nowDate);
      throw new RepositoryError('UNAUTHENTICATED', 'Incorrect PIN.');
    }

    this.resetPinAttempts(active.id);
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

  async enrollPin(pin: PinInput): Promise<void> {
    const validatedPin = parseOrThrow(PinInputSchema, pin);
    const active = await this.revalidateSession();
    if (!active) {
      throw new RepositoryError(
        'UNAUTHENTICATED',
        'Sign in with an active account to update your PIN.',
      );
    }

    const nowIso = this.db.storeContext.now();
    const salt = generateSaltHex();
    const hash = await hashSecretPbkdf2(
      validatedPin,
      salt,
      PBKDF2_ITERATIONS,
    );
    this.upsertPinCredential(active.id, salt, hash, nowIso);
    this.db.recordAuditEvent({
      workspaceId:
        active.role === 'ADMIN'
          ? null
          : this.db.storeContext.resolveActorWorkspaceId(active),
      actorId: active.id,
      action: 'PIN_ENROLLED',
      targetType: 'USER',
      targetId: active.id,
      summary: `Updated 6-digit PIN for ${active.handle}.`,
    });
  }

  async getPinCooldownState(
    identifier?: AccountIdentifier,
  ): Promise<PinCooldownState> {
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
    const cred = this.db.pinCredentials.find((c) => c.userId === target.id);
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
          fresh.status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'PIN_RESET',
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
    throw new RepositoryError(
      'FORBIDDEN',
      'Accounts must be provisioned through the authorized Users workflow.',
    );
  }

  // Mock only (not part of the AuthRepository contract) ----------------------

  private setActiveUser(userId: Id): void {
    const user = this.db.getUser(userId);
    this.user.set(user);
    if (user.role === 'ADMIN' && !this.selectedWorkspace()) {
      this.selectedWorkspace.set(DEFAULT_WORKSPACE_ID);
      this.db.storeContext.setActiveWorkspace(DEFAULT_WORKSPACE_ID);
    }
    this.reauthenticationRequired.set(false);
    this.revision.update((value) => value + 1);
    this.persist(userId, false);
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

  private recordFailedPinAttempt(userId: Id, now: Date): void {
    const nowIso = this.db.storeContext.now();
    this.db.pinCredentials = this.db.pinCredentials.map((cred) => {
      if (cred.userId !== userId) return cred;
      const expiredCooldown =
        cred.cooldownUntil !== null && Date.parse(cred.cooldownUntil) <= now.getTime();
      const baseAttempts = expiredCooldown ? 0 : cred.failedAttempts;
      const failedAttempts = baseAttempts + 1;
      const cooldownUntil =
        failedAttempts >= PIN_MAX_FAILED_ATTEMPTS
          ? new Date(
              now.getTime() + PIN_COOLDOWN_MINUTES * 60_000,
            ).toISOString()
          : null;
      return {
        ...cred,
        failedAttempts,
        cooldownUntil,
        updatedAt: nowIso,
      };
    });
    this.db.storeContext.persist();
  }

  private resetPinAttempts(userId: Id): void {
    const nowIso = this.db.storeContext.now();
    this.db.pinCredentials = this.db.pinCredentials.map((cred) =>
      cred.userId === userId &&
      (cred.failedAttempts !== 0 || cred.cooldownUntil !== null)
        ? { ...cred, failedAttempts: 0, cooldownUntil: null, updatedAt: nowIso }
        : cred,
    );
    this.db.storeContext.persist();
  }

  private upsertPinCredential(
    userId: Id,
    salt: string,
    hash: string,
    nowIso: string,
  ): void {
    const existing = this.db.pinCredentials.find((c) => c.userId === userId);
    const next = PinCredentialMetadataSchema.parse({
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
    this.db.pinCredentials = existing
      ? this.db.pinCredentials.map((c) => (c.userId === userId ? next : c))
      : [...this.db.pinCredentials, next];
    this.db.storeContext.persist();
  }

  private updateStoredUserStatus(userId: Id, status: User['status']): void {
    const index = this.db.users.findIndex((u) => u.id === userId);
    if (index >= 0) {
      this.db.users[index] = { ...this.db.users[index], status };
      this.db.storeContext.persist();
    }
  }

}
