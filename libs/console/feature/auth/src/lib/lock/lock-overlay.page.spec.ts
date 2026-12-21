import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTransloco } from '@jsverse/transloco';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type { AuthSessionState } from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LockOverlayPage } from './lock-overlay.page';

const NOW = Date.now();

const actor = {
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'cashier@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'CASHIER',
} as const;

const lockedSession: AuthSessionState = {
  status: 'LOCKED',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW - 60_000).toISOString(),
  lockedAt: new Date(NOW).toISOString(),
};

const unlockedSession: AuthSessionState = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW).toISOString(),
};

const expiredLockedSession: AuthSessionState = {
  status: 'LOCKED',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - 13 * 3600_000).toISOString(),
  expiresAt: new Date(NOW - 1 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW - 13 * 3600_000).toISOString(),
  lockedAt: new Date(NOW - 12 * 3600_000).toISOString(),
};

const enJson = {
  auth: {
    phase00Lock: {
      overlayLabel: 'Terminal lock overlay',
      locked: 'Terminal locked',
      password: 'Password',
      passwordError: 'Enter your password.',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      unlock: 'Unlock',
      unlocking: 'Unlocking…',
      signOut: 'Sign Out',
      invalidPassword: 'Invalid password.',
      serviceUnavailable: 'Service unavailable, try again later.',
      timedOut: 'The request timed out.',
      genericFailure: 'Unable to unlock. Try again.',
      lockAnnouncement: 'Session locked.',
      lockAnnouncementIdle: 'Session idle-locked.',
    },
  },
  shell: {
    auth: {
      phase00Lock: {
        lockAnnouncement: 'Session locked.',
        lockAnnouncementIdle: 'Session idle-locked.',
      },
      phase00Unavailable: {
        status: 'Service unavailable',
        title: 'Service unavailable',
        description:
          'You are offline. The session is unchanged; try again when connection is restored.',
        announcement:
          'Service unavailable. The session is unchanged; try again when connection is restored.',
      },
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedLockOverlayPage {
  form: any;
  submitting: any;
  failure: any;
  failureCount: any;
  showPassword: any;
  timedOut: any;
  staleForm: any;
  submitDisabled: any;
  isLocked: any;
  lockedEmail: any;
  submit(event: Event): Promise<void>;
  signOut(): Promise<void>;
  checkSessionExpiry(): void;
}

function setup(repo: Record<string, any>) {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  TestBed.configureTestingModule({
    providers: [
      { provide: Phase00AuthRepo, useValue: repo },
      { provide: Router, useValue: { navigateByUrl } },
      provideTransloco({
        loader: MockTranslocoLoader,
        config: {
          availableLangs: ['en'],
          defaultLang: 'en',
          fallbackLang: 'en',
        },
      }),
      ReactiveFormsModule,
    ],
  });
  const store = TestBed.inject(AuthSessionStore);
  return { repo, navigateByUrl, store };
}

function createPage(): TestedLockOverlayPage {
  return TestBed.runInInjectionContext(
    () => new LockOverlayPage(),
  ) as unknown as TestedLockOverlayPage;
}

function fill(page: TestedLockOverlayPage, password: string): void {
  page.form.controls.password.setValue(password);
}

function submitEvent(): SubmitEvent {
  return { preventDefault: vi.fn() } as unknown as SubmitEvent;
}

describe('LockOverlayPage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is locked only for a LOCKED session and exposes the retained email', () => {
    const { store } = setup({});
    const page = createPage();

    store.set(lockedSession);
    expect(page.isLocked()).toBe(true);
    expect(page.lockedEmail()).toBe('cashier@example.com');

    store.set(unlockedSession);
    expect(page.isLocked()).toBe(false);
    expect(page.lockedEmail()).toBeNull();

    store.set({ status: 'UNAUTHENTICATED' } as AuthSessionState);
    expect(page.isLocked()).toBe(false);
  });

  it('unlocks with the current user password only (no email field) and revalidates after', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: unlockedSession,
    });
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'UNLOCKED',
      session: unlockedSession,
    });
    const { store } = setup({ unlockPassword, refreshSession });
    const page = createPage();
    store.set(lockedSession);

    expect(Object.keys(page.form.controls)).toEqual(['password']);

    fill(page, 'secret123');
    await page.submit(submitEvent());

    expect(unlockPassword).toHaveBeenCalledWith(
      { sessionId: 'phase00-session-1', password: 'secret123' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(store.session()).toEqual(unlockedSession);
    expect(page.form.controls.password.value).toBe('');
    expect(refreshSession).toHaveBeenCalled();
  });

  it('stays locked for wrong passwords and escalates to sign-in on the fifth', async () => {
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_CREDENTIALS' },
    });
    const { store, navigateByUrl } = setup({ unlockPassword });
    const page = createPage();
    store.set(lockedSession);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      fill(page, `wrong${attempt}pass`);
      await page.submit(submitEvent());
    }
    expect(store.session()?.status).toBe('LOCKED');
    expect(navigateByUrl).not.toHaveBeenCalled();

    fill(page, 'wrong5pass');
    await page.submit(submitEvent());

    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('does not count offline SERVICE_UNAVAILABLE attempts toward escalation', async () => {
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { store, navigateByUrl } = setup({ unlockPassword });
    const page = createPage();
    store.set(lockedSession);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      fill(page, `offline${attempt}pass`);
      await page.submit(submitEvent());
    }

    expect(store.session()?.status).toBe('LOCKED');
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('shows the unavailable outcome offline and stays locked', async () => {
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    setup({ unlockPassword });
    const store = TestBed.inject(AuthSessionStore);
    const fixture = TestBed.createComponent(LockOverlayPage);
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedLockOverlayPage;

    store.set(lockedSession);
    fixture.detectChanges();
    fill(page, 'offlinepass');
    await page.submit(submitEvent());
    fixture.detectChanges();

    const live = fixture.nativeElement.querySelector(
      '[aria-live="polite"]',
    ) as HTMLElement;
    expect(live.textContent).toContain('Service unavailable');
    expect(store.session()?.status).toBe('LOCKED');
  });

  it('transitions the retained locked session to EXPIRED at the 12-hour expiry (panel replaces overlay)', async () => {
    const { store, navigateByUrl } = setup({});
    const page = createPage();
    store.set(expiredLockedSession);

    page.checkSessionExpiry();

    expect(store.session()?.status).toBe('EXPIRED');
    expect(store.session()?.id).toBe('phase00-session-1');
    expect(store.session()?.email).toBe('cashier@example.com');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('revalidates the retained session with the trusted boundary before unlocking', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: unlockedSession,
    });
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'UNLOCKED',
      session: unlockedSession,
    });
    const { store } = setup({ unlockPassword, refreshSession });
    const page = createPage();
    store.set(lockedSession);

    fill(page, 'secret123');
    await page.submit(submitEvent());

    expect(refreshSession.mock.invocationCallOrder[0]).toBeLessThan(
      unlockPassword.mock.invocationCallOrder[0],
    );
  });

  it('transitions to REVOKED (denied panel) when post-unlock revalidation reports a revoked session', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_REVOKED' },
    });
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'UNLOCKED',
      session: unlockedSession,
    });
    const { store, navigateByUrl } = setup({ unlockPassword, refreshSession });
    const page = createPage();
    store.set(lockedSession);

    fill(page, 'secret123');
    await page.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(0);

    expect(store.session()?.status).toBe('REVOKED');
    expect(store.session()?.email).toBe('cashier@example.com');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('never persists the password and clears it after a failure', async () => {
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_CREDENTIALS' },
    });
    const { store } = setup({ unlockPassword });
    const page = createPage();
    store.set(lockedSession);

    fill(page, 'secret123');
    await page.submit(submitEvent());

    expect(page.form.controls.password.value).toBe('');
    expect(sessionStorage.getItem('pos.auth.signin.password')).toBeNull();
    expect(store.session()?.status).toBe('LOCKED');
  });

  it('signs out, clears the store, and navigates to /auth/sign-in', async () => {
    const signOut = vi.fn().mockResolvedValue({ outcome: 'SUCCEEDED', value: null });
    const { store, navigateByUrl } = setup({ signOut });
    const page = createPage();
    store.set(lockedSession);

    await page.signOut();

    expect(signOut).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 'phase00-session-1' }),
    );
    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('signOut invalidates an in-flight unlock so a late UNLOCKED cannot restore content', async () => {
    let resolveUnlock!: (value: any) => void;
    const unlockPassword = vi.fn(
      () => new Promise((resolve) => (resolveUnlock = resolve)),
    );
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: unlockedSession,
    });
    const signOut = vi.fn().mockResolvedValue({ outcome: 'SUCCEEDED', value: null });
    const { store, navigateByUrl } = setup({ unlockPassword, refreshSession, signOut });
    const page = createPage();
    store.set(lockedSession);

    fill(page, 'secret123');
    const pending = page.submit(submitEvent());
    await page.signOut();

    resolveUnlock({ outcome: 'UNLOCKED', session: unlockedSession });
    await pending;

    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('signOut is single-flight', async () => {
    const signOut = vi.fn().mockResolvedValue({ outcome: 'SUCCEEDED', value: null });
    const { store } = setup({ signOut });
    const page = createPage();
    store.set(lockedSession);

    await Promise.all([page.signOut(), page.signOut()]);

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(store.session()).toBeNull();
  });

  it('guards duplicate submit while unlocking', async () => {
    let resolve!: (value: any) => void;
    const unlockPassword = vi.fn(
      () =>
        new Promise((resolvePromise) => {
          resolve = resolvePromise;
        }),
    );
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: unlockedSession,
    });
    const { store } = setup({ unlockPassword, refreshSession });
    const page = createPage();
    store.set(lockedSession);

    fill(page, 'secret123');
    const first = page.submit(submitEvent());
    const second = page.submit(submitEvent());

    expect(unlockPassword).toHaveBeenCalledTimes(1);

    resolve({ outcome: 'UNLOCKED', session: unlockedSession });
    await Promise.all([first, second]);
    expect(store.session()).toEqual(unlockedSession);
  });

  it('accessibility: focus, keyboard order, live announcements, and lock-event announcement', async () => {
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_CREDENTIALS' },
    });
    setup({ unlockPassword });
    const store = TestBed.inject(AuthSessionStore);
    store.set(lockedSession);

    const fixture = TestBed.createComponent(LockOverlayPage);
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedLockOverlayPage;
    const el = fixture.nativeElement as HTMLElement;

    const section = el.querySelector('section[aria-label]');
    expect(section).toBeTruthy();
    expect(el.textContent).toContain('cashier@example.com');

    const password = el.querySelector('input[type="password"]') as HTMLInputElement;
    expect(password).toBeTruthy();
    expect(password.hasAttribute('cdkfocusinitial')).toBe(true);
    // Programmatic focus alongside the CDK trap is deterministic.
    expect(document.activeElement).toBe(password);

    const focusables = Array.from(el.querySelectorAll('input, button'));
    const passwordIndex = focusables.indexOf(password);
    const unlock = el.querySelector('button[type="submit"]') as HTMLButtonElement;
    const signOut = Array.from(el.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Sign Out',
    ) as HTMLButtonElement;
    expect(focusables[passwordIndex + 1]).toBeTruthy();
    expect(focusables.indexOf(unlock)).toBeGreaterThan(passwordIndex);
    expect(focusables.indexOf(signOut)).toBeGreaterThan(focusables.indexOf(unlock));

    const toggle = el.querySelector('button[aria-pressed]') as HTMLButtonElement;
    expect(toggle).toBeTruthy();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    const live = el.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live).toBeTruthy();
    // Lock-event announcement: the live region should expose the retained
    // locked identity on render, not only after a failed attempt.
    expect(live.textContent).toContain('cashier@example.com');

    page.form.controls.password.setValue('wrongpass');
    await page.submit({ preventDefault: vi.fn() } as never);
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();

    expect(live.textContent).toContain('Invalid password');
  });

  it('disables submit and reports loading while an attempt is in flight', async () => {
    let resolveAttempt!: (value: any) => void;
    const unlockPassword = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveAttempt = resolve;
        }),
    );
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: unlockedSession,
    });
    const { store } = setup({ unlockPassword, refreshSession });
    const page = createPage();
    store.set(lockedSession);

    fill(page, 'secret123');
    const pending = page.submit(submitEvent());

    expect(page.submitting()).toBe(true);
    expect(page.submitDisabled()).toBe(true);

    resolveAttempt({ outcome: 'UNLOCKED', session: unlockedSession });
    await pending;
    expect(page.submitting()).toBe(false);
    expect(page.submitDisabled()).toBe(false);
  });

  it('reports a timeout and allows a retry without escalating', async () => {
    const unlockPassword = vi
      .fn()
      .mockImplementationOnce(
        (_input: unknown, options: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            options.signal.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            );
          }),
      )
      .mockResolvedValue({
        outcome: 'FAILED',
        error: { code: 'INVALID_CREDENTIALS' },
      });
    const { store } = setup({ unlockPassword });
    const page = createPage();
    store.set(lockedSession);

    fill(page, 'secret123');
    const pending = page.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(15_000);
    await pending;

    expect(page.timedOut()).toBe(true);
    expect(store.session()?.status).toBe('LOCKED');

    fill(page, 'secret123');
    await page.submit(submitEvent());

    expect(unlockPassword).toHaveBeenCalledTimes(2);
    expect(page.timedOut()).toBe(false);
    expect(store.session()?.status).toBe('LOCKED');
  });

  it('escalates an unlock RATE_LIMITED to sign-in (clears store, never unlocks)', async () => {
    const unlockPassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'RATE_LIMITED', retryAfterSeconds: 30 },
    });
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: unlockedSession,
    });
    const { store, navigateByUrl } = setup({ unlockPassword, refreshSession });
    const page = createPage();
    store.set(lockedSession);

    fill(page, 'secret123');
    await page.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(0);

    expect(page.form.controls.password.value).toBe('');
    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('clears a stale password when the overlay re-opens and reports it', () => {
    setup({});
    const store = TestBed.inject(AuthSessionStore);
    const fixture = TestBed.createComponent(LockOverlayPage);
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedLockOverlayPage;

    store.set(lockedSession);
    fixture.detectChanges();
    fill(page, 'stale1234');
    expect(page.form.controls.password.value).toBe('stale1234');

    store.set(unlockedSession);
    fixture.detectChanges();
    store.set(lockedSession);
    fixture.detectChanges();

    expect(page.form.controls.password.value).toBe('');
    expect(page.staleForm()).toBe(true);
  });
});
