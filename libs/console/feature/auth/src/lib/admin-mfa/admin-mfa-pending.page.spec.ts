import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTransloco } from '@jsverse/transloco';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type { AuthSessionState, MfaPendingSessionState } from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminMfaPendingPage } from './admin-mfa-pending.page';

const NOW = Date.now();

const mfaSession: MfaPendingSessionState = {
  status: 'MFA_PENDING',
  id: 'phase00-mfa-1',
  userId: 'admin-1',
  email: 'admin@example.com',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  mfaChallengeExpiresAt: new Date(NOW + 15 * 60_000).toISOString(),
};

const activeSession = {
  status: 'ACTIVE',
  id: 'phase00-mfa-1',
  actor: {
    scope: 'WORKSPACE',
    userId: 'admin-1',
    email: 'admin@example.com',
    workspaceId: 'ws-default',
    workspaceRole: 'OWNER',
  },
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW).toISOString(),
} as AuthSessionState;

const terminalSession = {
  status: 'REVOKED',
  id: 'phase00-mfa-1',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW - 60_000).toISOString(),
} as unknown as AuthSessionState;

const enJson = {
  auth: {
    phase00AdminMfa: {
      panelLabel: 'Admin second factor',
      title: 'Admin Second Factor',
      subtitle: 'Confirm your identity with your authenticator app.',
      tag: 'MFA',
      signedInAs: 'Signed in as',
      code: 'Authentication code',
      codeAria: '6-digit authentication code',
      codeHint: 'Enter the 6-digit code from your authenticator app.',
      codeError: 'Enter the 6-digit code.',
      verify: 'Verify',
      verifying: 'Verifying…',
      enroll: 'Enroll authenticator',
      enrolling: 'Enrolling…',
      setupAuthenticator: 'First time? Set up authenticator',
      backToVerify: 'Back to verification',
      enrollTitle: 'No authenticator enrolled yet?',
      enrollDescription: 'Enter the code to enroll it, then verify to continue.',
      invalidCode: 'Invalid code.',
      remainingAttempts: '{{count}} attempts remaining.',
      challengeAnnouncement:
        'Platform admin second factor required. Enter the 6-digit code from your authenticator app.',
      rateLimited: 'Too many attempts. Sign in again to continue.',
      serviceUnavailable: 'Service unavailable, try again later.',
      timedOut: 'The request timed out. Check your connection and try again.',
      genericFailure: 'Unable to verify the code. Try again.',
      staleForm: 'A previous code was cleared.',
      returnToSignIn: 'Return to Sign In',
      recoveryHelp: 'Lost access to your authenticator? Contact support.',
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedAdminMfaPage {
  form: any;
  submitting: any;
  enrolling: any;
  cancelling: any;
  failure: any;
  failureCount: any;
  remainingAttempts: any;
  timedOut: any;
  staleForm: any;
  mode: any;
  session: any;
  email: any;
  busy: any;
  primaryLabelKey: any;
  submit(event: Event): Promise<void>;
  cancel(): Promise<void>;
  toggleMode(): void;
}

function setup(overrides: Record<string, any> = {}) {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  const repo = {
    verifyTotpChallenge: vi.fn(),
    enrollTotp: vi.fn(),
    signOut: vi.fn().mockResolvedValue({ outcome: 'SUCCEEDED', value: null }),
    readSession: vi.fn(),
    ...overrides,
  };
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

function createPage(): TestedAdminMfaPage {
  return TestBed.runInInjectionContext(
    () => new AdminMfaPendingPage(),
  ) as unknown as TestedAdminMfaPage;
}

function fill(page: TestedAdminMfaPage, code: string): void {
  page.form.controls.code.setValue(code);
}

function submitEvent(): SubmitEvent {
  return { preventDefault: vi.fn() } as unknown as SubmitEvent;
}

function startChallenge(store: AuthSessionStore): TestedAdminMfaPage {
  store.set(mfaSession);
  return createPage();
}

describe('AdminMfaPendingPage', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders for an MFA_PENDING session with a numeric 6-digit transient code field', async () => {
    setup({ verifyTotpChallenge: vi.fn() });
    const store = TestBed.inject(AuthSessionStore);
    store.set(mfaSession);
    const fixture = TestBed.createComponent(AdminMfaPendingPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedAdminMfaPage;
    const el = fixture.nativeElement as HTMLElement;

    expect(page.email()).toBe('admin@example.com');
    expect(el.textContent).toContain('admin@example.com');

    const input = el.querySelector('input') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.maxLength).toBe(6);
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.getAttribute('pattern')).toBe('[0-9]*');
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
    expect(Object.keys(page.form.controls)).toEqual(['code']);
    expect(el.querySelectorAll('input[type="email"]').length).toBe(0);
  });

  it('verifies a valid code, stores the ACTIVE session and navigates to /console', async () => {
    const verifyTotpChallenge = vi.fn().mockResolvedValue({
      outcome: 'AUTHENTICATED',
      session: activeSession,
    });
    const { store, navigateByUrl } = setup({ verifyTotpChallenge });
    const page = startChallenge(store);

    fill(page, '123456');
    await page.submit(submitEvent());

    expect(verifyTotpChallenge).toHaveBeenCalledWith(
      { sessionId: 'phase00-mfa-1', code: '123456' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(store.session()).toEqual(activeSession);
    expect(navigateByUrl).toHaveBeenCalledWith('/console');
    expect(page.form.controls.code.value).toBe('');
  });

  it('stays on the challenge for wrong codes, clears the code, and escalates on the fifth', async () => {
    const verifyTotpChallenge = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_OR_EXPIRED_PROOF' },
    });
    const { store, navigateByUrl } = setup({ verifyTotpChallenge });
    const page = startChallenge(store);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      fill(page, `00000${attempt}`);
      await page.submit(submitEvent());
      expect(page.form.controls.code.value).toBe('');
    }
    expect(store.session()?.status).toBe('MFA_PENDING');
    expect(page.failureCount()).toBe(4);
    expect(page.remainingAttempts()).toBe(1);
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');

    fill(page, '999999');
    await page.submit(submitEvent());

    expect(page.failureCount()).toBe(5);
    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('navigates to sign-in on RATE_LIMITED without counting it as a wrong code', async () => {
    const verifyTotpChallenge = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'RATE_LIMITED' },
    });
    const { store, navigateByUrl } = setup({ verifyTotpChallenge });
    const page = startChallenge(store);

    fill(page, '123456');
    await page.submit(submitEvent());

    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
    expect(page.failureCount()).toBe(0);
  });

  it('navigates to sign-in when INVALID_OR_EXPIRED_PROOF means the session is no longer MFA_PENDING', async () => {
    const readSession = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: terminalSession,
    });
    const verifyTotpChallenge = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_OR_EXPIRED_PROOF' },
    });
    const { store, navigateByUrl } = setup({ verifyTotpChallenge, readSession });
    const page = startChallenge(store);

    fill(page, '123456');
    await page.submit(submitEvent());

    expect(readSession).toHaveBeenCalled();
    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('keeps the challenge on SERVICE_UNAVAILABLE without counting the attempt', async () => {
    const verifyTotpChallenge = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { store, navigateByUrl } = setup({ verifyTotpChallenge });
    const page = startChallenge(store);

    fill(page, '123456');
    await page.submit(submitEvent());

    expect(store.session()?.status).toBe('MFA_PENDING');
    expect(page.failureCount()).toBe(0);
    expect(page.remainingAttempts()).toBe(5);
    expect(page.failure()?.code).toBe('SERVICE_UNAVAILABLE');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it.each(['SESSION_EXPIRED', 'SESSION_REVOKED', 'UNAUTHENTICATED'])(
    '%s navigates to sign-in without a retry option',
    async (code) => {
      const verifyTotpChallenge = vi.fn().mockResolvedValue({
        outcome: 'FAILED',
        error: { code },
      });
      const { store, navigateByUrl } = setup({ verifyTotpChallenge });
      const page = startChallenge(store);

      fill(page, '123456');
      await page.submit(submitEvent());

      expect(store.session()).toBeNull();
      expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
    },
  );

  it('reports a timeout, clears the code, and allows a retry without counting', async () => {
    vi.useFakeTimers();
    const verifyTotpChallenge = vi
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
        error: { code: 'INVALID_OR_EXPIRED_PROOF' },
      });
    const { store } = setup({ verifyTotpChallenge });
    const page = startChallenge(store);

    fill(page, '123456');
    const pending = page.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(15_000);
    await pending;

    expect(page.timedOut()).toBe(true);
    expect(store.session()?.status).toBe('MFA_PENDING');
    expect(page.failureCount()).toBe(0);
    expect(page.form.controls.code.value).toBe('');

    fill(page, '123456');
    await page.submit(submitEvent());

    expect(verifyTotpChallenge).toHaveBeenCalledTimes(2);
    expect(page.timedOut()).toBe(false);
  });

  it('cancel invalidates an in-flight verify so a late AUTHENTICATED cannot store/navigate', async () => {
    let resolveVerify!: (value: any) => void;
    const verifyTotpChallenge = vi.fn(
      () => new Promise((resolve) => (resolveVerify = resolve)),
    );
    const { store, navigateByUrl } = setup({ verifyTotpChallenge });
    const page = startChallenge(store);

    fill(page, '123456');
    const pending = page.submit(submitEvent());
    await page.cancel();

    resolveVerify({ outcome: 'AUTHENTICATED', session: activeSession });
    await pending;

    expect(store.session()).not.toEqual(activeSession);
    expect(navigateByUrl).not.toHaveBeenCalledWith('/console');
  });

  it('reports a stale attempt and clears the code when the screen re-opens', () => {
    setup({ verifyTotpChallenge: vi.fn() });
    globalThis.sessionStorage.setItem('pos.auth.adminmfa.attempt', '1');
    const store = TestBed.inject(AuthSessionStore);
    const page = startChallenge(store);

    expect(page.staleForm()).toBe(true);
    expect(page.form.controls.code.value).toBe('');
    expect(
      globalThis.sessionStorage.getItem('pos.auth.adminmfa.attempt'),
    ).toBeNull();
  });

  it('guards duplicate submit while a verification is in flight', async () => {
    let resolveAttempt!: (value: any) => void;
    const verifyTotpChallenge = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveAttempt = resolve;
        }),
    );
    const { store } = setup({ verifyTotpChallenge });
    const page = startChallenge(store);

    fill(page, '123456');
    const first = page.submit(submitEvent());
    const second = page.submit(submitEvent());

    expect(verifyTotpChallenge).toHaveBeenCalledTimes(1);

    resolveAttempt({ outcome: 'FAILED', error: { code: 'INVALID_OR_EXPIRED_PROOF' } });
    await Promise.all([first, second]);
    expect(verifyTotpChallenge).toHaveBeenCalledTimes(1);
  });

  it('disables the primary action and shows progress while verifying', async () => {
    let resolveAttempt!: (value: any) => void;
    const verifyTotpChallenge = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveAttempt = resolve;
        }),
    );
    setup({ verifyTotpChallenge });
    const store = TestBed.inject(AuthSessionStore);
    store.set(mfaSession);

    const fixture = TestBed.createComponent(AdminMfaPendingPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedAdminMfaPage;
    const el = fixture.nativeElement as HTMLElement;

    fill(page, '123456');
    const pending = page.submit(submitEvent());
    fixture.detectChanges();

    expect(page.submitting()).toBe(true);
    expect(page.busy()).toBe(true);
    const submitButton = el.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
    expect(el.querySelector('mat-progress-bar')).toBeTruthy();

    resolveAttempt({ outcome: 'FAILED', error: { code: 'INVALID_OR_EXPIRED_PROOF' } });
    await pending;
    fixture.detectChanges();
    expect(submitButton.disabled).toBe(false);
  });

  it('shows the validation error and does not submit an invalid code', async () => {
    const verifyTotpChallenge = vi.fn();
    setup({ verifyTotpChallenge });
    const store = TestBed.inject(AuthSessionStore);
    store.set(mfaSession);

    const fixture = TestBed.createComponent(AdminMfaPendingPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedAdminMfaPage;
    const el = fixture.nativeElement as HTMLElement;

    fill(page, '123');
    await page.submit(submitEvent());
    fixture.detectChanges();

    expect(verifyTotpChallenge).not.toHaveBeenCalled();
    expect(page.form.invalid).toBe(true);
    expect(page.form.controls.code.touched).toBe(true);
    expect(el.textContent).toContain('Enter the 6-digit code.');
  });

  it('enrolls first, then verifies with the same code', async () => {
    const enrollTotp = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: {
        userId: 'admin-1',
        status: 'ENROLLED',
        enrolledAt: new Date(NOW).toISOString(),
        updatedAt: new Date(NOW).toISOString(),
      },
    });
    const verifyTotpChallenge = vi.fn().mockResolvedValue({
      outcome: 'AUTHENTICATED',
      session: activeSession,
    });
    const { store, navigateByUrl } = setup({ enrollTotp, verifyTotpChallenge });
    const page = startChallenge(store);

    page.toggleMode();
    expect(page.mode()).toBe('enrollment');

    fill(page, '123456');
    await page.submit(submitEvent());

    expect(enrollTotp).toHaveBeenCalledWith(
      {
        sessionId: 'phase00-mfa-1',
        code: '123456',
        idempotencyKey: expect.any(String),
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(verifyTotpChallenge).toHaveBeenCalledWith(
      { sessionId: 'phase00-mfa-1', code: '123456' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(store.session()).toEqual(activeSession);
    expect(navigateByUrl).toHaveBeenCalledWith('/console');
  });

  it('stays on enrollment when enrollTotp fails and does not count it as a wrong code', async () => {
    const enrollTotp = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_OR_EXPIRED_PROOF' },
    });
    const { store, navigateByUrl } = setup({ enrollTotp });
    const page = startChallenge(store);

    page.toggleMode();
    fill(page, '123456');
    await page.submit(submitEvent());

    expect(store.session()?.status).toBe('MFA_PENDING');
    expect(page.failureCount()).toBe(0);
    expect(page.failure()?.code).toBe('INVALID_OR_EXPIRED_PROOF');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('accessibility: focus, keyboard order, live region, and attempt count', async () => {
    const verifyTotpChallenge = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_OR_EXPIRED_PROOF' },
    });
    setup({ verifyTotpChallenge });
    const store = TestBed.inject(AuthSessionStore);
    store.set(mfaSession);

    const fixture = TestBed.createComponent(AdminMfaPendingPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedAdminMfaPage;
    const el = fixture.nativeElement as HTMLElement;

    const input = el.querySelector('input') as HTMLInputElement;
    expect(input.hasAttribute('cdkfocusinitial')).toBe(true);
    // Programmatic focus alongside the CDK trap is deterministic.
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-label')).toBe('6-digit authentication code');

    const live = el.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live).toBeTruthy();
    expect(live.textContent).toContain(
      'Platform admin second factor required',
    );

    const focusables = Array.from(el.querySelectorAll('input, button'));
    const inputIndex = focusables.indexOf(input);
    const verify = el.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    const toggle = Array.from(el.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Set up authenticator'),
    ) as HTMLButtonElement;
    const back = Array.from(el.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Return to Sign In'),
    ) as HTMLButtonElement;
    expect(focusables.indexOf(verify)).toBeGreaterThan(inputIndex);
    expect(focusables.indexOf(toggle)).toBeGreaterThan(
      focusables.indexOf(verify),
    );
    expect(focusables.indexOf(back)).toBeGreaterThan(
      focusables.indexOf(toggle),
    );

    fill(page, '000000');
    await page.submit(submitEvent());
    fixture.detectChanges();

    expect(live.textContent).toContain('attempts remaining');
    expect(el.textContent).toContain('Invalid code');
  });
});