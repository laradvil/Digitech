import { inject } from '@angular/core';
import { User } from '@lib/console-domain';

import { MOCK_DATA_OPTIONS } from '../mock-data-options';
import { MOCK_DATABASE } from '../mock-database';
import { MockAuthRepo } from './mock-auth.repo';

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError');
}

export function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(abortError());
  }
  if (ms <= 0) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export abstract class MockBaseRepo {
  protected readonly db = inject(MOCK_DATABASE);
  protected readonly auth = inject(MockAuthRepo);
  protected readonly options = inject(MOCK_DATA_OPTIONS);

  protected get actor(): User | null {
    return this.auth.currentUser();
  }

  /**
   * Waits to simulate network latency, THEN does the work. Doing it in that order means an
   * aborted read stops early, and a mutation only applies once its "response" is due, like a
   * real request.
   */
  protected async respondInPromise<T>(
    work: () => T,
    signal?: AbortSignal,
  ): Promise<T> {
    await wait(this.options.latencyMs, signal);
    if (
      this.options.failureRate > 0 &&
      Math.random() < this.options.failureRate
    ) {
      throw new Error('Mock API failure');
    }
    return work();
  }
}
