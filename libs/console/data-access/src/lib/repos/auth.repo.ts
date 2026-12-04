import { Signal } from '@angular/core';
import { Id, User } from '@lib/shared-domain';

export abstract class AuthRepo {
  /** Null = signed out (guest). */
  abstract readonly currentUser: Signal<User | null>;
  abstract signIn(userId: Id): Promise<void>;
  abstract signOut(): Promise<void>;
}
