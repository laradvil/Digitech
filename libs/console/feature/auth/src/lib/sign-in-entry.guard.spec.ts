import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthSessionStore } from '@console/data-access';
import type { AuthSessionState } from '@console/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { signInEntryGuard } from './sign-in-entry.guard';

describe('signInEntryGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthSessionStore,
        { provide: Router, useValue: { parseUrl: vi.fn((url: string) => url) } },
      ],
    });
    sessionStorage.clear();
  });

  function runGuard(session: AuthSessionState | null): boolean | string {
    const store = TestBed.inject(AuthSessionStore);
    if (session) store.set(session);
    return TestBed.runInInjectionContext(() =>
      signInEntryGuard({} as never, {} as never),
    );
  }

  it('allows unauthenticated, expired, and revoked entry states', () => {
    expect(runGuard(null)).toBe(true);
    expect(runGuard({ status: 'UNAUTHENTICATED' } as AuthSessionState)).toBe(true);
    expect(runGuard({ status: 'EXPIRED' } as AuthSessionState)).toBe(true);
    expect(runGuard({ status: 'REVOKED' } as AuthSessionState)).toBe(true);
  });

  it('sends an ACTIVE session to the console', () => {
    expect(runGuard({ status: 'ACTIVE' } as AuthSessionState)).toBe('/console');
  });

  it('sends an MFA_PENDING session to admin-mfa', () => {
    expect(runGuard({ status: 'MFA_PENDING' } as AuthSessionState)).toBe(
      '/auth/admin-mfa',
    );
  });

  it('sends a LOCKED session to the lock screen', () => {
    expect(runGuard({ status: 'LOCKED' } as AuthSessionState)).toBe(
      '/signin:lock',
    );
  });

  it('decides from the store, not a persisted id', () => {
    sessionStorage.setItem('pos.phase00.session.id', 'phase00-session-1');
    // The id alone must not grant a route/access.
    expect(runGuard(null)).toBe(true);

    const store = TestBed.inject(AuthSessionStore);
    store.set({ status: 'ACTIVE' } as AuthSessionState);
    sessionStorage.removeItem('pos.phase00.session.id');
    expect(runGuard({ status: 'ACTIVE' } as AuthSessionState)).toBe('/console');
  });
});
