import { Signal } from '@angular/core';
import { User } from '@lib/shared-domain';
import { Observable } from 'rxjs';

export abstract class AuthRepo {
  /** Null = signed out (guest). */
  abstract readonly currentUser: Signal<User | null>;
  abstract signOut(): Observable<void>;
}
