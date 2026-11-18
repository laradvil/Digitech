import { inject } from '@angular/core';
import { User } from '@lib/shared-domain';
import { defer, delay, Observable, of } from 'rxjs';

import { MOCK_DB } from './database';
import { MOCK_OPTIONS } from './mock-options';
import { MockAuthRepo } from './repos/mock-auth.repo';

/** Shared plumbing: latency, error propagation, current actor. */
export abstract class MockBase {
  protected readonly db = inject(MOCK_DB);
  protected readonly auth = inject(MockAuthRepo);
  private readonly options = inject(MOCK_OPTIONS);

  protected get actor(): User | null {
    return this.auth.currentUser();
  }

  /** Runs `fn` lazily on subscribe; a thrown RepositoryError becomes an Observable error. */
  protected respond<T>(fn: () => T): Observable<T> {
    return defer(() => of(fn())).pipe(delay(this.options.latencyMs));
  }
}
