import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { RepositoryError } from '@lib/shared-data-access';
import {
  AccountIdentifier,
  ActivateAccountInput,
  DEFAULT_WORKSPACE_ID,
  Id,
  PinInput,
  PinSignInInput,
  UnlockSessionInput,
  User,
  WorkspaceId,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import {
  AuthRepo,
  AuthSessionResult,
  PinCooldownState,
  SessionInvalidationReason,
} from '../../repos/auth.repo';
import { MOCK_DB } from '../database';
import { MOCK_OPTIONS } from '../mock-options';

const STORAGE_KEY = 'console.mockUser';

@Injectable()
export class MockAuthRepo extends AuthRepo {
  private readonly db = inject(MOCK_DB);
  private readonly options = inject(MOCK_OPTIONS);
  private readonly user = signal<User | null>(null);
  private readonly revision = signal(0);

  readonly currentUser: Signal<User | null> = this.user.asReadonly();
  readonly activeWorkspaceId: Signal<WorkspaceId | null> = computed(() => {
    const active = this.user();
    if (!active) return null;
    return active.workspaceId ?? DEFAULT_WORKSPACE_ID;
  });
  readonly sessionRevision: Signal<number> = this.revision.asReadonly();

  constructor() {
    super();
    // A remembered choice wins over initialUserId. An empty string means "guest".
    const stored = this.readStored();
    const startId =
      stored !== null ? stored || null : this.options.initialUserId;
    if (startId) {
      try {
        this.user.set(this.db.getUser(startId));
      } catch {
        this.user.set(null); // the stored id no longer exists in the seed
      }
    }
  }

  async signOut(): Promise<void> {
    this.user.set(null);
    this.revision.update((value) => value + 1);
    this.persist('');
  }

  async signIn(userId: Id): Promise<void> {
    this.signInAs(userId);
  }

  async signInWithPin(_input: PinSignInInput): Promise<AuthSessionResult> {
    throw new RepositoryError(
      'UNKNOWN',
      'PIN authentication is implemented in Phase 10D.',
    );
  }

  async activateWithPin(
    _input: ActivateAccountInput,
  ): Promise<AuthSessionResult> {
    throw new RepositoryError(
      'UNKNOWN',
      'Account activation is implemented in Phase 10D.',
    );
  }

  async reauthenticateWithPin(_input: UnlockSessionInput): Promise<void> {
    throw new RepositoryError(
      'UNKNOWN',
      'Session PIN reauthentication is implemented in Phase 10D.',
    );
  }

  async enrollPin(_pin: PinInput): Promise<void> {
    throw new RepositoryError(
      'UNKNOWN',
      'PIN enrollment is implemented in Phase 10D.',
    );
  }

  async getPinCooldownState(
    _identifier?: AccountIdentifier,
  ): Promise<PinCooldownState> {
    return {
      failedAttempts: 0,
      cooldownUntil: null,
      isLockedOut: false,
    };
  }

  async invalidateSession(
    _reason: SessionInvalidationReason = 'MANUAL',
  ): Promise<void> {
    this.user.set(null);
    this.revision.update((value) => value + 1);
    this.persist('');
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
      this.user.set(fresh);
      this.revision.update((value) => value + 1);
      return fresh;
    } catch {
      await this.invalidateSession('MEMBERSHIP_REVOKED');
      return null;
    }
  }

  async signUp(handle: string): Promise<User> {
    const user = this.db.createUser(handle, 'CASHIER');
    this.signInAs(user.id);
    return user;
  }

  // Mock only (not part of the AuthRepository contract) ----------------------

  signInAs(userId: Id): void {
    this.user.set(this.db.getUser(userId));
    this.revision.update((value) => value + 1);
    this.persist(userId);
  }

  /** Re-read the signed-in user after their profile changed. */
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

  private readStored(): string | null {
    if (!this.options.persistUser) return null;
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null; // storage blocked, or running on the server
    }
  }

  private persist(value: string): void {
    if (!this.options.persistUser) return;
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // ignore: persistence is a convenience only
    }
  }
}
