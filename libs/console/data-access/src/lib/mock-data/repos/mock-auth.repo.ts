import { inject, Injectable, Signal, signal } from '@angular/core';
import { Id, User } from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { AuthRepo } from '../../repos/auth.repo';
import { MOCK_DB } from '../database';
import { MOCK_OPTIONS } from '../mock-options';

const STORAGE_KEY = 'console.mockUser';

@Injectable()
export class MockAuthRepo extends AuthRepo {
  private readonly db = inject(MOCK_DB);
  private readonly options = inject(MOCK_OPTIONS);
  private readonly user = signal<User | null>(null);

  readonly currentUser: Signal<User | null> = this.user.asReadonly();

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
    this.persist('');
  }

  async signIn(userId: Id): Promise<void> {
    this.signInAs(userId);
  }

  async signUp(handle: string): Promise<User> {
    const user = this.db.createUser(handle, 'CASHIER');
    this.signInAs(user.id);
    return user;
  }

  // Mock only (not part of the AuthRepository contract) ----------------------

  signInAs(userId: Id): void {
    this.user.set(this.db.getUser(userId));
    this.persist(userId);
  }

  /** Re-read the signed-in user after their profile changed. */
  refresh(): void {
    const current = this.user();
    if (current) this.user.set(this.db.getUser(current.id));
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
