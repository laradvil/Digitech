import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { AuthSessionStore } from '@console/data-access';
import type {
  ActiveSessionState,
  ExpiredSessionState,
  LockedSessionState,
  MfaPendingSessionState,
  RevokedSessionState,
  UnauthenticatedSessionState,
} from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionExpiredPanel } from './session-expired.panel';

const NOW = Date.now();

const actor = {
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'cashier@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'CASHIER',
} as const;

const activeSessionExpiringSoon: ActiveSessionState = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - (12 * 3600_000 - 2_000)).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW - 1_000).toISOString(),
};

const activeSessionFresh: ActiveSessionState = {
  status: 'ACTIVE',
  id: 'phase00-session-2',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - (12 * 3600_000 - 10_000)).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW - 1_000).toISOString(),
};

const activeSessionFreshLong: ActiveSessionState = {
  status: 'ACTIVE',
  id: 'phase00-session-2',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - (12 * 3600_000 - 15_000)).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW - 1_000).toISOString(),
};

const lockedSessionExpiringSoon: LockedSessionState = {
  status: 'LOCKED',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - (12 * 3600_000 - 2_000)).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW - 1_000).toISOString(),
  lockedAt: new Date(NOW - 60_000).toISOString(),
};

const expiredSession: ExpiredSessionState = {
  status: 'EXPIRED',
  id: 'phase00-session-1',
  userId: 'user-1',
  email: 'cashier@example.com',
  authenticatedAt: new Date(NOW - 13 * 3600_000).toISOString(),
  expiresAt: new Date(NOW - 1 * 3600_000).toISOString(),
};

const revokedSession: RevokedSessionState = {
  status: 'REVOKED',
  id: 'phase00-session-1',
  userId: 'user-1',
  email: 'cashier@example.com',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
};

const unauthenticatedSession: UnauthenticatedSessionState = {
  status: 'UNAUTHENTICATED',
};

const mfaPendingSession: MfaPendingSessionState = {
  status: 'MFA_PENDING',
  id: 'phase00-session-2',
  userId: 'admin-1',
  email: 'admin@example.com',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  mfaChallengeExpiresAt: new Date(NOW + 15 * 60_000).toISOString(),
};

const enJson = {
  auth: {
    phase00SessionExpired: {
      panelLabel: 'Session expired',
      title: 'Session Expired',
      subtitle: 'Your session exceeded its maximum age.',
      tag: 'EXPIRED',
      status: 'Session expired',
      announcement:
        'Your session has expired. Sign in again with your email and password to continue.',
      expiredAs: 'Session for',
      emptyTitle: 'Sign-in required',
      emptyDescription:
        'This session has expired and protected content is no longer available. Sign in again with your email and password to continue.',
      signIn: 'Sign In',
    },
  },
  shell: {
    auth: {
      phase00SessionExpired: {
        panelLabel: 'Session expired',
        title: 'Session Expired',
        subtitle: 'Your session exceeded its maximum age.',
        tag: 'EXPIRED',
        status: 'Session expired',
        announcement:
          'Your session has expired. Sign in again with your email and password to continue.',
        expiredAs: 'Session for',
        emptyTitle: 'Sign-in required',
        emptyDescription:
          'This session has expired and protected content is no longer available. Sign in again with your email and password to continue.',
        signIn: 'Sign In',
      },
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedPanel {
  visible: any;
  expiredEmail: any;
  goToSignIn(): void;
}

function setup() {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  TestBed.configureTestingModule({
    providers: [
      { provide: Router, useValue: { navigateByUrl } },
      provideTransloco({
        loader: MockTranslocoLoader,
        config: {
          availableLangs: ['en'],
          defaultLang: 'en',
          fallbackLang: 'en',
        },
      }),
    ],
  });
  const store = TestBed.inject(AuthSessionStore);
  return { navigateByUrl, store };
}

function createFixture() {
  const fixture = TestBed.createComponent(SessionExpiredPanel);
  fixture.detectChanges();
  return fixture;
}

function panel(fixture: ReturnType<typeof createFixture>): TestedPanel {
  return fixture.componentInstance as unknown as TestedPanel;
}

function element(fixture: ReturnType<typeof createFixture>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

describe('SessionExpiredPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('latches on EXPIRED, captures the email, clears the store, and offers only sign-in', () => {
    const { navigateByUrl, store } = setup();
    store.set(expiredSession);
    const fixture = createFixture();
    fixture.detectChanges();

    const p = panel(fixture);
    const el = element(fixture);

    expect(p.visible()).toBe(true);
    expect(p.expiredEmail()).toBe('cashier@example.com');
    expect(store.session()).toBeNull();
    expect(el.textContent).toContain('cashier@example.com');
    expect(el.textContent).toContain('Sign In');
    expect(el.querySelectorAll('button').length).toBe(1);
    expect(el.textContent).not.toContain('Unlock');

    el.querySelector('button')?.click();
    fixture.detectChanges();

    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
    expect(store.session()).toBeNull();
  });

  it('renders the panel at absolute 12-hour expiry while offline', async () => {
    const { store } = setup();
    store.set(activeSessionExpiringSoon);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(panel(fixture).visible()).toBe(false);
    expect(store.session()?.status).toBe('ACTIVE');

    await vi.advanceTimersByTimeAsync(3_000);

    expect(panel(fixture).visible()).toBe(true);
    expect(store.session()).toBeNull();
  });

  it('renders the panel for an expired LOCKED session without offering unlock', async () => {
    const { store } = setup();
    store.set(lockedSessionExpiringSoon);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(panel(fixture).visible()).toBe(false);

    await vi.advanceTimersByTimeAsync(3_000);

    expect(panel(fixture).visible()).toBe(true);
    expect(store.session()).toBeNull();
    expect(element(fixture).querySelectorAll('button').length).toBe(1);
    expect(element(fixture).textContent).not.toContain('Unlock');
  });

  it.each(['REVOKED', 'UNAUTHENTICATED', 'MFA_PENDING'])(
    'does not latch on %s',
    (status) => {
      const { store } = setup();
      const session =
        status === 'REVOKED'
          ? revokedSession
          : status === 'UNAUTHENTICATED'
            ? unauthenticatedSession
            : mfaPendingSession;
      store.set(session as never);
      const fixture = createFixture();
      fixture.detectChanges();

      expect(panel(fixture).visible()).toBe(false);
      expect(store.session()?.status).toBe(status);
    },
  );

  it('focuses the heading and announces once with a single live region', async () => {
    const { store } = setup();
    store.set(expiredSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    const el = element(fixture);
    const live = el.querySelectorAll('[aria-live="polite"]');
    expect(live.length).toBe(1);
    expect(live[0].textContent).toContain('Sign in again');
    const heading = el.querySelector('div[tabindex="-1"]');
    expect(heading).toBeTruthy();
    expect(heading?.textContent).toContain('Session Expired');
expect(document.activeElement).toBe(heading);
    expect(el.querySelectorAll('button').length).toBe(1);
  });

  it('labels the dialog with the heading and keeps the live region separate', async () => {
    const { store } = setup();
    store.set(expiredSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = element(fixture);
    const dialog = el.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.getAttribute('aria-labelledby')).toBe(
      'pos-session-expired-heading',
    );
    const heading = el.querySelector('#pos-session-expired-heading') as HTMLElement;
    expect(heading).toBeTruthy();
    expect(heading.getAttribute('tabindex')).toBe('-1');
    const live = el.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live).toBeTruthy();
    expect(live.id).toBe('');
  });

  it('does not extend absolute expiry on activity', async () => {
    const { store } = setup();
    store.set(activeSessionExpiringSoon);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    await vi.advanceTimersByTimeAsync(1_000);
    store.set({
      ...activeSessionExpiringSoon,
      lastActivityAt: new Date().toISOString(),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(2_000);

    expect(panel(fixture).visible()).toBe(true);
    expect(store.session()).toBeNull();
  });

  it('re-schedules for a renewed session and does not expire the old id', async () => {
    const { store } = setup();
    store.set(activeSessionExpiringSoon);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    await vi.advanceTimersByTimeAsync(1_000);
    store.set(activeSessionFreshLong);
    fixture.detectChanges();
    await fixture.whenStable();
    // Flush the reschedule effect/timer before advancing, so the assertion
    // is not sensitive to effect-scheduling under the full suite.
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(2_000);
    expect(panel(fixture).visible()).toBe(false);
    expect(store.session()?.id).toBe('phase00-session-2');

    // The renewed session has ~13s left after this point; let it expire.
    await vi.advanceTimersByTimeAsync(20_000);
    expect(panel(fixture).visible()).toBe(true);
    expect(store.session()).toBeNull();
  });
});