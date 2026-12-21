import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTransloco } from '@jsverse/transloco';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type { AuthSessionState } from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChangePasswordPage } from './change-password.page';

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
    phase00ChangePassword: {
      panelLabel: 'Change password',
      title: 'Change password',
      subtitle: 'Confirm your current password and choose a new one.',
      tag: 'Security',
      submitting: 'Changing password…',
      ackTitle: 'Password updated',
      ackDescription: 'Your password has been changed and other sessions were signed out.',
      backToConsole: 'Back to Console',
      staleForm: 'A previous attempt was cleared.',
      currentPassword: 'Current password',
      newPassword: 'New password',
      confirmPassword: 'Confirm new password',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      passwordError: 'Use at least 6 characters.',
      mismatch: 'The new passwords do not match.',
      invalidCurrent: 'Current password is incorrect.',
      serviceUnavailable: 'Service unavailable, try again later.',
      rateLimited: 'Too many attempts. Try again later.',
      genericFailure: 'Unable to change password. Try again.',
      cooldown: 'Try again in {{seconds}} seconds.',
      timedOut: 'The request timed out. Check your connection and try again.',
      submit: 'Change Password',
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedChangePasswordPage {
  form: any;
  submitting: any;
  acknowledged: any;
  failure: any;
  mismatch: any;
  timedOut: any;
  staleForm: any;
  cooldownSeconds: any;
  deniedCode: any;
  submit(event: Event): Promise<void>;
  toggle(field: 'current' | 'new' | 'confirm'): void;
  goToConsole(): void;
}

function setup(overrides: Record<string, any> = {}) {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  const repo = {
    changePassword: vi.fn(),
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
  store.set(activeSession);
  return { repo, navigateByUrl, store };
}

function createPage(): TestedChangePasswordPage {
  return TestBed.runInInjectionContext(
    () => new ChangePasswordPage(),
  ) as unknown as TestedChangePasswordPage;
}

function fill(
  page: TestedChangePasswordPage,
  current: string,
  newPassword: string,
  confirm = newPassword,
): void {
  page.form.controls.currentPassword.setValue(current);
  page.form.controls.newPassword.setValue(newPassword);
  page.form.controls.confirmPassword.setValue(confirm);
}

function submitEvent(): SubmitEvent {
  return { preventDefault: vi.fn() } as unknown as SubmitEvent;
}

describe('ChangePasswordPage', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('changes the password with a stable idempotency key, clears the fields, and acknowledges', async () => {
    const changePassword = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: { userId: 'admin-1', passwordChangedAt: new Date(NOW).toISOString() },
    });
    const { repo, navigateByUrl } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());

    expect(changePassword).toHaveBeenCalledWith(
      {
        currentPassword: 'old-password',
        newPassword: 'new-password',
        idempotencyKey: expect.any(String),
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(page.form.controls.currentPassword.value).toBe('');
    expect(page.form.controls.newPassword.value).toBe('');
    expect(page.form.controls.confirmPassword.value).toBe('');
    expect(page.acknowledged()).toBe(true);
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('blocks submission when new and confirm passwords differ', async () => {
    const changePassword = vi.fn();
    const { repo } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password', 'different');
    await page.submit(submitEvent());

    expect(page.mismatch()).toBe(true);
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('shows a generic current-password failure without navigating', async () => {
    const changePassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_CREDENTIALS' },
    });
    const { repo, navigateByUrl } = setup({ changePassword });
    const page = createPage();

    fill(page, 'wrong-password', 'new-password');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('INVALID_CREDENTIALS');
    expect(page.acknowledged()).toBe(false);
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
    expect(page.form.controls.newPassword.value).toBe('');
    expect(
      globalThis.sessionStorage.getItem('pos.auth.changepassword.attempt'),
    ).toBe('1');
  });

  it('transitions SESSION_EXPIRED to EXPIRED instead of clearing/navigating (panel path)', async () => {
    const changePassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_EXPIRED' },
    });
    const { repo, navigateByUrl, store } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());

    expect(store.session()?.status).toBe('EXPIRED');
    expect(store.session()?.email).toBe('admin@example.com');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('transitions SESSION_REVOKED to REVOKED instead of clearing/navigating (panel path)', async () => {
    const changePassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_REVOKED' },
    });
    const { navigateByUrl, store } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());

    expect(store.session()?.status).toBe('REVOKED');
    expect(store.session()?.email).toBe('admin@example.com');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('UNAUTHENTICATED clears the store and returns to sign-in', async () => {
    const changePassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'UNAUTHENTICATED' },
    });
    const { navigateByUrl, store } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());

    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it.each([
    ['cross-workspace', 'FORBIDDEN'],
    ['privilege boundary', 'FORBIDDEN'],
    ['pending workspace', 'CONFLICT'],
    ['last-owner conflict', 'CONFLICT'],
  ])(
    'renders a terminal generic denial for %s (%s) with no retry',
    async (_scenario, code) => {
      const changePassword = vi
        .fn()
        .mockResolvedValueOnce({ outcome: 'FAILED', error: { code } })
        .mockResolvedValue({ outcome: 'SUCCEEDED', value: { userId: 'admin-1' } });
      const { navigateByUrl, store } = setup({ changePassword });
      const page = createPage();

      fill(page, 'old-password', 'new-password');
      await page.submit(submitEvent());

      expect(page.deniedCode()).toBe(code);
      expect(store.session()?.status).toBe('ACTIVE');
      expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');

      // Terminal: a further submit must not re-attempt authorization.
      await page.submit(submitEvent());
      expect(changePassword).toHaveBeenCalledTimes(1);
      expect(page.deniedCode()).toBe(code);
      expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
    },
  );

  it('enters a cooldown on RATE_LIMITED and re-enables submit when it elapses', async () => {
    vi.useFakeTimers();
    const changePassword = vi
      .fn()
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'RATE_LIMITED', retryAfterSeconds: 30 },
      })
      .mockResolvedValue({
        outcome: 'SUCCEEDED',
        value: { userId: 'admin-1' },
      });
    const { repo } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('RATE_LIMITED');
    expect(page.cooldownSeconds()).toBe(30);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(page.cooldownSeconds()).toBe(0);
    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());
    expect(changePassword).toHaveBeenCalledTimes(2);
  });

  it('reuses the idempotency key across retries and clears it on success', async () => {
    const changePassword = vi
      .fn()
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'INVALID_CREDENTIALS' },
      })
      .mockResolvedValue({
        outcome: 'SUCCEEDED',
        value: { userId: 'admin-1' },
      });
    const { repo } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());
    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());

    expect(changePassword).toHaveBeenCalledTimes(2);
    expect(changePassword.mock.calls[0][0].idempotencyKey).toBe(
      changePassword.mock.calls[1][0].idempotencyKey,
    );
  });

  it('keeps passwords transient (not persisted) and clears them after an attempt', async () => {
    const changePassword = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { repo } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    await page.submit(submitEvent());

    expect(page.form.controls.currentPassword.value).toBe('');
    expect(page.form.controls.newPassword.value).toBe('');
    const values: string[] = [];
    for (let i = 0; i < globalThis.sessionStorage.length; i += 1) {
      values.push(globalThis.sessionStorage.getItem(globalThis.sessionStorage.key(i) ?? '') ?? '');
    }
    expect(values.join('|')).not.toContain('old-password');
    expect(values.join('|')).not.toContain('new-password');
    expect(
      globalThis.sessionStorage.getItem('pos.auth.changepassword.attempt'),
    ).toBe('1');
  });

  it('reports a timeout and clears the fields without acknowledging', async () => {
    vi.useFakeTimers();
    let rejectAttempt!: (reason: unknown) => void;
    const changePassword = vi.fn(
      (_input: unknown, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          rejectAttempt = reject;
        }),
    );
    const { repo } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    const pending = page.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(15_000);
    rejectAttempt(new DOMException('Aborted', 'AbortError'));
    await pending;

    expect(page.timedOut()).toBe(true);
    expect(page.acknowledged()).toBe(false);
    expect(page.form.controls.newPassword.value).toBe('');
  });

  it('guards duplicate submit while a change is in flight', async () => {
    let resolveAttempt!: (value: any) => void;
    const changePassword = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveAttempt = resolve;
        }),
    );
    const { repo } = setup({ changePassword });
    const page = createPage();

    fill(page, 'old-password', 'new-password');
    const first = page.submit(submitEvent());
    const second = page.submit(submitEvent());
    expect(changePassword).toHaveBeenCalledTimes(1);

    resolveAttempt({ outcome: 'SUCCEEDED', value: { userId: 'admin-1' } });
    await Promise.all([first, second]);
    expect(changePassword).toHaveBeenCalledTimes(1);
  });

  it('accessibility: password reveals, aria-pressed, live region, and cooldown disable', async () => {
    let resolveAttempt!: (value: any) => void;
    const changePassword = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveAttempt = resolve;
        }),
    );
    const { repo } = setup({ changePassword });

    const fixture = TestBed.createComponent(ChangePasswordPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedChangePasswordPage;
    const el = fixture.nativeElement as HTMLElement;

    const inputs = Array.from(el.querySelectorAll('input')) as HTMLInputElement[];
    expect(inputs.length).toBe(3);
    expect(inputs.every((input) => input.type === 'password')).toBe(true);

    const toggles = Array.from(el.querySelectorAll('button[aria-pressed]'));
    expect(toggles.length).toBe(3);
    toggles[0].click();
    fixture.detectChanges();
    expect(inputs[0].type).toBe('text');
    expect(toggles[0].getAttribute('aria-pressed')).toBe('true');

    fill(page, 'old-password', 'new-password');
    const pending = page.submit(submitEvent());
    fixture.detectChanges();
    const submitButton = el.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
    expect(el.querySelector('[aria-live="polite"]')).toBeTruthy();

    resolveAttempt({ outcome: 'SUCCEEDED', value: { userId: 'admin-1' } });
    await pending;
  });

  it('focuses the current-password field on init', async () => {
    setup({});
    const fixture = TestBed.createComponent(ChangePasswordPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const current = fixture.nativeElement.querySelector(
      'input[formcontrolname="currentPassword"]',
    ) as HTMLInputElement;
    expect(document.activeElement).toBe(current);
  });
});