import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTransloco } from '@jsverse/transloco';
import { AuthSessionStore, Phase00AuthRepo, RoleAccessService } from '@console/data-access';
import type { AuthSessionState } from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PasswordResetPage } from './password-reset.page';

const NOW = Date.now();

const activeSession = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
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

const enJson = {
  auth: {
    phase00PasswordReset: {
      panelLabel: 'Password reset',
      title: 'Reset password',
      subtitle: 'Enter your email to receive a reset link.',
      tag: 'Reset',
      sending: 'Sending…',
      ackTitle: 'Check your email',
      ackDescription: 'If an account exists, reset instructions have been sent.',
      backToSignIn: 'Back to Sign In',
      staleForm: 'We restored the email you entered earlier.',
      clearStaleForm: 'Clear',
      email: 'Email',
      emailError: 'Enter a valid email address.',
      genericNotice: 'If an account exists, we have sent reset instructions.',
      serviceUnavailable: 'Service unavailable, try again later.',
      rateLimited: 'Too many requests. Try again later.',
      genericFailure: 'Unable to send the reset email. Try again.',
      cooldown: 'Try again in {{seconds}} seconds.',
      timedOut: 'The request timed out. Check your connection and try again.',
      sendResetEmail: 'Send Reset Email',
      changePasswordLink: 'Change password instead',
      adminResetLink: 'Admin reset request',
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedPasswordResetPage {
  form: any;
  submitting: any;
  acknowledged: any;
  failure: any;
  timedOut: any;
  staleForm: any;
  cooldownSeconds: any;
  submitDisabled: any;
  canChangePassword: any;
  canAdminReset: any;
  submit(event: Event): Promise<void>;
  clearStaleForm(): void;
  goToSignIn(): void;
  goToChangePassword(): void;
  goToAdminReset(): void;
}

function setup(overrides: Record<string, any> = {}) {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  const repo = {
    requestPasswordReset: vi.fn(),
    changePassword: vi.fn(),
    initiateAdminPasswordReset: vi.fn(),
    readSession: vi.fn(),
    ...overrides,
  };
  const access = { can: vi.fn(() => false) };
  TestBed.configureTestingModule({
    providers: [
      { provide: Phase00AuthRepo, useValue: repo },
      { provide: RoleAccessService, useValue: access },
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
  return { repo, navigateByUrl, store, access };
}

function createPage(): TestedPasswordResetPage {
  return TestBed.runInInjectionContext(
    () => new PasswordResetPage(),
  ) as unknown as TestedPasswordResetPage;
}

function fill(page: TestedPasswordResetPage, email: string): void {
  page.form.controls.email.setValue(email);
}

function submitEvent(): SubmitEvent {
  return { preventDefault: vi.fn() } as unknown as SubmitEvent;
}

function start(store: AuthSessionStore): TestedPasswordResetPage {
  return createPage();
}

describe('PasswordResetPage', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a generic acknowledgment for a successful request and clears the email', async () => {
    const requestPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: { accepted: true },
    });
    const { repo, store } = setup({ requestPasswordReset });
    const page = start(store);
    store.set(activeSession);

    fill(page, 'reset@example.com');
    await page.submit(submitEvent());

    expect(requestPasswordReset).toHaveBeenCalledWith(
      { email: 'reset@example.com' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(page.acknowledged()).toBe(true);
    expect(page.form.controls.email.value).toBe('');
    expect(sessionStorage.getItem('pos.auth.passwordreset.email')).toBeNull();
  });

  it('enters a cooldown on RATE_LIMITED and re-enables submit when it elapses', async () => {
    vi.useFakeTimers();
    const requestPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'RATE_LIMITED', retryAfterSeconds: 30 },
    });
    const { repo, store } = setup({ requestPasswordReset });
    const page = start(store);

    fill(page, 'reset@example.com');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('RATE_LIMITED');
    expect(page.cooldownSeconds()).toBe(30);
    expect(page.submitDisabled()).toBe(true);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(page.cooldownSeconds()).toBe(0);
    expect(page.submitDisabled()).toBe(false);
  });

  it('shows SERVICE_UNAVAILABLE without acknowledging and keeps the email for stale restore', async () => {
    const requestPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { repo, store } = setup({ requestPasswordReset });
    const page = start(store);

    fill(page, 'reset@example.com');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('SERVICE_UNAVAILABLE');
    expect(page.acknowledged()).toBe(false);
    expect(
      sessionStorage.getItem('pos.auth.passwordreset.email'),
    ).toBe('reset@example.com');
  });

  it('reports a timeout, keeps the email, and allows a retry', async () => {
    vi.useFakeTimers();
    let rejectAttempt!: (reason: unknown) => void;
    const requestPasswordReset = vi.fn(
      (_input: unknown, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          rejectAttempt = reject;
        }),
    );
    const { repo, store } = setup({ requestPasswordReset });
    const page = start(store);

    fill(page, 'reset@example.com');
    const pending = page.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(15_000);
    rejectAttempt(new DOMException('Aborted', 'AbortError'));
    await pending;

    expect(page.timedOut()).toBe(true);
    expect(page.acknowledged()).toBe(false);
    expect(
      sessionStorage.getItem('pos.auth.passwordreset.email'),
    ).toBe('reset@example.com');

    requestPasswordReset.mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: { accepted: true },
    });
    fill(page, 'reset@example.com');
    await page.submit(submitEvent());
    expect(requestPasswordReset).toHaveBeenCalledTimes(2);
    expect(page.acknowledged()).toBe(true);
  });

  it('restores a stale email and clears it on demand', () => {
    setup({ requestPasswordReset: vi.fn() });
    globalThis.sessionStorage.setItem('pos.auth.passwordreset.email', 'old@example.com');
    const store = TestBed.inject(AuthSessionStore);
    const page = start(store);

    expect(page.staleForm()).toBe(true);
    expect(page.form.controls.email.value).toBe('old@example.com');

    page.clearStaleForm();
    expect(page.staleForm()).toBe(false);
    expect(page.form.controls.email.value).toBe('');
    expect(
      globalThis.sessionStorage.getItem('pos.auth.passwordreset.email'),
    ).toBeNull();
  });

  it('guards duplicate submit while a request is in flight', async () => {
    let resolveAttempt!: (value: any) => void;
    const requestPasswordReset = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveAttempt = resolve;
        }),
    );
    const { repo, store } = setup({ requestPasswordReset });
    const page = start(store);

    fill(page, 'reset@example.com');
    const first = page.submit(submitEvent());
    const second = page.submit(submitEvent());
    expect(requestPasswordReset).toHaveBeenCalledTimes(1);

    resolveAttempt({ outcome: 'SUCCEEDED', value: { accepted: true } });
    await Promise.all([first, second]);
    expect(requestPasswordReset).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid email without calling the operation', async () => {
    const requestPasswordReset = vi.fn();
    const { repo, store } = setup({ requestPasswordReset });
    const page = start(store);

    fill(page, 'not-an-email');
    await page.submit(submitEvent());

    expect(requestPasswordReset).not.toHaveBeenCalled();
    expect(page.form.invalid).toBe(true);
    expect(page.form.controls.email.touched).toBe(true);
  });

  it('accessibility: email input semantics, live region, and context links', async () => {
    const requestPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: { accepted: true },
    });
    const { repo, store, access } = setup({ requestPasswordReset });
    access.can.mockReturnValue(true);
    store.set(activeSession);

    const fixture = TestBed.createComponent(PasswordResetPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedPasswordResetPage;
    const el = fixture.nativeElement as HTMLElement;

    const input = el.querySelector('input') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.type).toBe('email');
    expect(input.getAttribute('autocomplete')).toBe('email');
    expect(el.querySelector('[aria-live="polite"]')).toBeTruthy();
    expect(el.textContent).toContain('Change password instead');
    expect(el.textContent).toContain('Admin reset request');

    fill(page, 'reset@example.com');
    await page.submit(submitEvent());
    fixture.detectChanges();
    expect(el.textContent).toContain('Check your email');
  });

  it('focuses the email field on init', async () => {
    const { store } = setup({});
    store.set(activeSession);
    const fixture = TestBed.createComponent(PasswordResetPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const email = fixture.nativeElement.querySelector(
      'input[type="email"]',
    ) as HTMLInputElement;
    expect(document.activeElement).toBe(email);
  });
});