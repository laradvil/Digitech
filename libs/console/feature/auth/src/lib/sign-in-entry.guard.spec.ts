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
});
