import { TestBed } from '@angular/core/testing';
import { Router, NavigationEnd } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTransloco } from '@jsverse/transloco';
import {
  AuthSessionStore,
  DEV_QUICK_LOGIN_STORAGE_KEY,
  Phase00AuthRepo,
} from '@console/data-access';
import type {
  ActiveSessionState,
  MfaPendingSessionState,
} from '@console/domain';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SignInPage } from './sign-in.page';

const NOW = '2026-12-20T00:00:00.000Z';
const STALE_EMAIL_KEY = 'pos.auth.signin.email';

const actor = {
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'cashier@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'CASHIER',
} as const;

const activeSession: ActiveSessionState = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
};

const mfaPendingSession: MfaPendingSessionState = {
  status: 'MFA_PENDING',
  id: 'phase00-session-2',
  userId: 'admin-1',
  email: 'admin@example.com',
  authenticatedAt: NOW,
  mfaChallengeExpiresAt: '2026-12-20T00:15:00.000Z',
};

const enJson = {
  auth: {
    phase00SignIn: {
      panelLabel: 'Sign in',
      title: 'Sign In',
      subtitle: 'Sign in',
      tag: 'SECURE',
      email: 'Email',
      emailError: 'Enter a valid email address.',
      password: 'Password',
      passwordError: 'Enter your password.',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      submit: 'Sign In',
      submitting: 'Signing in…',
      forgotPassword: 'Forgot your password?',
      invalidCredentials: 'Invalid email or password.',
      rateLimited: 'Too many attempts.',
      rateLimitedWithSeconds: 'Try again in {{seconds}} seconds.',
      serviceUnavailable: 'Service unavailable, try again later.',
      genericFailure: 'Unable to sign in. Try again.',
      timedOut: 'The request timed out.',
      resetAcknowledged: '',
      staleForm: 'This form kept the email from an earlier attempt.',
      clearStaleForm: 'Clear',
      mfaPendingTitle: '',
      mfaPendingDescription: '',
      backToSignIn: '',
    },
    phase00PasswordReset: { title: 'Password reset', description: '' },
    phase00RateLimited: {
      rateLimited: 'Too many attempts. Try again later.',
      cooldown: 'Try again in {{seconds}} seconds.',
      announcement:
        'Too many attempts. Please wait for the cooldown to end, then try again.',
    },
  },
  shell: {
    auth: {
      phase00RateLimited: {
        rateLimited: 'Too many attempts. Try again later.',
        cooldown: 'Try again in {{seconds}} seconds.',
        announcement:
          'Too many attempts. Please wait for the cooldown to end, then try again.',
      },
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedSignInPage {
  form: any;
  submitting: any;
  failure: any;
  retryBlocked: any;
  timedOut: any;
  staleForm: any;
  showPassword: any;
  cooldownSeconds: any;
  quickLoginTotpHint: any;
  submitDisabled: any;
  submit(event: Event): Promise<void>;
  togglePassword(): void;
  clearStaleForm(): void;
  goToPasswordReset(): void;
}

function setup(signIn: (input: any, opts?: any) => Promise<any>) {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  const events = new Subject<unknown>();
  TestBed.configureTestingModule({
    providers: [
      { provide: Phase00AuthRepo, useValue: { signIn } },
      { provide: Router, useValue: { navigateByUrl, events } },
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
  return { signIn, navigateByUrl, store, events };
}

function createComponent(): TestedSignInPage {
  return TestBed.runInInjectionContext(() => new SignInPage()) as unknown as TestedSignInPage;
}

function fill(page: TestedSignInPage, email: string, password: string): void {
  page.form.controls.email.setValue(email);
  page.form.controls.password.setValue(password);
}

function submitEvent(): SubmitEvent {
  return { preventDefault: vi.fn() } as unknown as SubmitEvent;
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('SignInPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
  });

  it('submits credentials, stores an ACTIVE session, and navigates to /console', async () => {
    const signIn = vi
      .fn()
      .mockResolvedValue({ outcome: 'AUTHENTICATED', session: activeSession });
    const { navigateByUrl, store } = setup(signIn);
    const page = createComponent();

    fill(page, 'cashier@example.com', 'secret123');
    await page.submit(submitEvent());

    expect(signIn).toHaveBeenCalledWith(
      { email: 'cashier@example.com', password: 'secret123' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(store.session()).toEqual(activeSession);
    expect(navigateByUrl).toHaveBeenCalledWith('/console');
    expect(page.failure()).toBeNull();
  });

  it('stores an MFA_PENDING session and navigates to /auth/admin-mfa', async () => {
    const signIn = vi
      .fn()
      .mockResolvedValue({ outcome: 'MFA_PENDING', session: mfaPendingSession });
    const { navigateByUrl, store } = setup(signIn);
    const page = createComponent();

    fill(page, 'admin@example.com', 'secret123');
    await page.submit(submitEvent());

    expect(store.session()).toEqual(mfaPendingSession);
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/admin-mfa');
  });

  it('shows a generic INVALID_CREDENTIALS error, clears the password, and keeps the email', async () => {
    const signIn = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_CREDENTIALS' },
    });
    const { navigateByUrl } = setup(signIn);
    const page = createComponent();

    fill(page, 'cashier@example.com', 'wrongpass');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('INVALID_CREDENTIALS');
    expect(page.form.controls.password.value).toBe('');
    expect(sessionStorage.getItem(STALE_EMAIL_KEY)).toBe('cashier@example.com');
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('pos.auth.signin.password')).toBeNull();
  });

  it('counts down the RATE_LIMITED cooldown, disables submit, and re-enables after it elapses', async () => {
    vi.useFakeTimers();
    const signIn = vi
      .fn()
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'RATE_LIMITED', retryAfterSeconds: 42 },
      })
      .mockResolvedValue({ outcome: 'AUTHENTICATED', session: activeSession });
    const { navigateByUrl, store } = setup(signIn);
    const page = createComponent();

    fill(page, 'cashier@example.com', 'secret123');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('RATE_LIMITED');
    expect(page.cooldownSeconds()).toBe(42);
    expect(page.retryBlocked()).toBe(false);
    expect(page.submitDisabled()).toBe(true);
    expect(navigateByUrl).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(42_000);
    expect(page.cooldownSeconds()).toBe(0);
    expect(page.submitDisabled()).toBe(false);

    // Retry after the cooldown re-submits and succeeds (the page keeps the
    // form transient, so refill before retrying).
    fill(page, 'cashier@example.com', 'secret123');
    await page.submit(submitEvent());
    expect(signIn).toHaveBeenCalledTimes(2);
    expect(store.session()).toEqual(activeSession);
    expect(navigateByUrl).toHaveBeenCalledWith('/console');
  });

  it('falls back to 60 seconds when RATE_LIMITED omits retryAfterSeconds', async () => {
    vi.useFakeTimers();
    const signIn = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'RATE_LIMITED' },
    });
    const { navigateByUrl } = setup(signIn);
    const page = createComponent();

    fill(page, 'cashier@example.com', 'secret123');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('RATE_LIMITED');
    expect(page.cooldownSeconds()).toBe(60);
    expect(page.submitDisabled()).toBe(true);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(page.cooldownSeconds()).toBe(0);
    expect(page.submitDisabled()).toBe(false);
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('blocks retry after SERVICE_UNAVAILABLE', async () => {
    const signIn = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { navigateByUrl } = setup(signIn);
    const page = createComponent();

    fill(page, 'cashier@example.com', 'secret123');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('SERVICE_UNAVAILABLE');
    expect(page.retryBlocked()).toBe(true);
    expect(page.submitDisabled()).toBe(true);
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('guards duplicate submit while a request is in flight', async () => {
    let resolve!: (value: any) => void;
    const signIn = vi.fn(
      () =>
        new Promise((resolvePromise) => {
          resolve = resolvePromise;
        }),
    );
    const { navigateByUrl } = setup(signIn);
    const page = createComponent();

    fill(page, 'cashier@example.com', 'secret123');
    const first = page.submit(submitEvent());
    const second = page.submit(submitEvent());

    expect(signIn).toHaveBeenCalledTimes(1);

    resolve({ outcome: 'AUTHENTICATED', session: activeSession });
    await Promise.all([first, second]);
    expect(navigateByUrl).toHaveBeenCalledWith('/console');
  });

  it('restores a stale email draft and clears it on action', () => {
    sessionStorage.setItem(STALE_EMAIL_KEY, 'old@example.com');
    const { signIn } = setup(vi.fn());
    const page = createComponent();

    expect(page.form.controls.email.value).toBe('old@example.com');
    expect(page.staleForm()).toBe(true);

    page.clearStaleForm();
    expect(page.form.controls.email.value).toBe('');
    expect(page.staleForm()).toBe(false);
    expect(sessionStorage.getItem(STALE_EMAIL_KEY)).toBeNull();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('times out, stops the in-flight state, and does not navigate', async () => {
    vi.useFakeTimers();
    const signIn = vi.fn(
      (_input: any, opts?: { signal?: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          opts?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        }),
    );
    const { navigateByUrl } = setup(signIn);
    const page = createComponent();

    fill(page, 'cashier@example.com', 'secret123');
    const pending = page.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(15_000);
    await pending;

    expect(page.timedOut()).toBe(true);
    expect(page.submitting()).toBe(false);
    expect(page.submitDisabled()).toBe(false);
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('never persists the password and exposes a live status region with keyboard order', async () => {
    const signIn = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_CREDENTIALS' },
    });
    setup(signIn);
    const fixture = TestBed.createComponent(SignInPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="status"][aria-live="polite"]')).toBeTruthy();

    const email = el.querySelector('input[type="email"]') as HTMLInputElement;
    const password = el.querySelector('input[type="password"]') as HTMLInputElement;
    expect(email).toBeTruthy();
    expect(password).toBeTruthy();

    const toggle = el.querySelector('button[aria-label]') as HTMLButtonElement;
    expect(toggle).toBeTruthy();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    const focusables = Array.from(el.querySelectorAll('input, button'));
    expect(focusables[0]).toBe(email);
    expect(focusables[1]).toBe(password);
    expect(focusables[2]).toBe(toggle);

    const emailInput = el.querySelector('input[type="email"]') as HTMLInputElement;
    emailInput.value = 'cashier@example.com';
    emailInput.dispatchEvent(new Event('input', { bubbles: true }));

    const passwordInput = el.querySelectorAll('input')[1] as HTMLInputElement;
    passwordInput.value = 'secret123';
    passwordInput.dispatchEvent(new Event('input', { bubbles: true }));

    const submit = el.querySelector('button[type="submit"]') as HTMLButtonElement;
    submit.click();
    await flush();

    expect(sessionStorage.getItem('pos.auth.signin.password')).toBeNull();
    expect(passwordInput.value).toBe('');
  });

  it('navigates to the password-reset route from the recovery link', () => {
    const { navigateByUrl } = setup(vi.fn());
    const page = createComponent();

    page.goToPasswordReset();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/password-reset');
  });

  it('toggles password visibility without losing the value', () => {
    setup(vi.fn());
    const page = createComponent();

    expect(page.showPassword()).toBe(false);
    page.togglePassword();
    expect(page.showPassword()).toBe(true);
    page.togglePassword();
    expect(page.showPassword()).toBe(false);
  });

  it('does not submit an invalid form', async () => {
    const signIn = vi.fn();
    const { navigateByUrl } = setup(signIn);
    const page = createComponent();

    fill(page, 'not-an-email', '123');
    await page.submit(submitEvent());

    expect(signIn).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(page.failure()).toBeNull();
  });

  it('consumes the dev quick-login handoff once and prefills email/password with the TOTP hint', () => {
    setup(vi.fn());
    sessionStorage.setItem(
      DEV_QUICK_LOGIN_STORAGE_KEY,
      JSON.stringify({
        email: 'admin@phase00.example.test',
        password: 'admin-password',
        totpHint: '123456',
      }),
    );

    const page = createComponent();

    expect(page.form.controls.email.value).toBe('admin@phase00.example.test');
    expect(page.form.controls.password.value).toBe('admin-password');
    expect(page.quickLoginTotpHint()).toBe('123456');
    expect(sessionStorage.getItem(DEV_QUICK_LOGIN_STORAGE_KEY)).toBeNull();
    expect(page.staleForm()).toBe(false);
  });

  it('consumes the handoff on a later NavigationEnd (quick-login on the same route)', () => {
    const { events } = setup(vi.fn());
    const page = createComponent();
    expect(page.form.controls.email.value).toBe('');

    sessionStorage.setItem(
      DEV_QUICK_LOGIN_STORAGE_KEY,
      JSON.stringify({
        email: 'owner@phase00.example.test',
        password: 'owner-password',
      }),
    );
    events.next(new NavigationEnd(1, '/auth/sign-in', '/auth/sign-in'));

    expect(page.form.controls.email.value).toBe('owner@phase00.example.test');
    expect(page.form.controls.password.value).toBe('owner-password');
    expect(page.quickLoginTotpHint()).toBeNull();
    expect(sessionStorage.getItem(DEV_QUICK_LOGIN_STORAGE_KEY)).toBeNull();
  });

  it('ignores and removes a malformed dev quick-login entry', () => {
    setup(vi.fn());
    sessionStorage.setItem(DEV_QUICK_LOGIN_STORAGE_KEY, '{not-json');

    const page = createComponent();

    expect(page.form.controls.email.value).toBe('');
    expect(page.form.controls.password.value).toBe('');
    expect(page.quickLoginTotpHint()).toBeNull();
    expect(sessionStorage.getItem(DEV_QUICK_LOGIN_STORAGE_KEY)).toBeNull();
  });

  it('focuses the email field on init', () => {
    setup(vi.fn());
    const fixture = TestBed.createComponent(SignInPage);
    fixture.detectChanges();

    const email = fixture.nativeElement.querySelector(
      'input[type="email"]',
    ) as HTMLInputElement;
    expect(document.activeElement).toBe(email);
  });
});
