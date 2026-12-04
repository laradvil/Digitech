import { Signal } from '@angular/core';
import { User } from '@lib/shared-domain';

export abstract class AuthRepo {
  /** Null = signed out (guest). */
  abstract readonly currentUser: Signal<User | null>;
  abstract signOut(): Promise<void>;
}
