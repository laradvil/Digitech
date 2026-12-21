import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthSessionStore } from '../stores/auth-session.store';
import type { AuthSessionState } from '@console/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { activeSessionGuard, mfaPendingGuard } from './role.guard';

describe('F1 guards store-only (persisted id is not a grant)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthSessionStore,
        { provide: Router, useValue: { parseUrl: vi.fn((url: string) => url) } },
      ],
    });
    sessionStorage.clear();
  });

  function runGuard(
    guard: () => boolean | string,
    session: AuthSessionState | null,
  ): boolean | string {
    const store = TestBed.inject(AuthSessionStore);
    if (session) store.set(session);
    return TestBed.runInInjectionContext(() => guard({} as never, {} as never));
  }

  const active = { status: 'ACTIVE' } as AuthSessionState;
  const mfaPending = { status: 'MFA_PENDING' } as AuthSessionState;
  const unauthenticated = { status: 'UNAUTHENTICATED' } as AuthSessionState;

  it('activeSessionGuard allows store ACTIVE and denies store UNAUTHENTICATED despite a persisted id', () => {
    sessionStorage.setItem('pos.phase00.session.id', 'phase00-session-1');
    expect(runGuard(activeSessionGuard, active)).toBe(true);

    sessionStorage.removeItem('pos.phase00.session.id');
    expect(runGuard(activeSessionGuard, unauthenticated)).not.toBe(true);
  });

  it('mfaPendingGuard allows store MFA_PENDING and sends store ACTIVE to the console despite a persisted id', () => {
    sessionStorage.setItem('pos.phase00.session.id', 'phase00-session-1');
    expect(runGuard(mfaPendingGuard, mfaPending)).toBe(true);

    sessionStorage.removeItem('pos.phase00.session.id');
    expect(runGuard(mfaPendingGuard, active)).toBe('/console');
  });
});