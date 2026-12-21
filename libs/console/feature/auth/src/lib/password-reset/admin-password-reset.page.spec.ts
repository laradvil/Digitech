import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTransloco } from '@jsverse/transloco';
import {
  AuthSessionStore,
  Phase00AuthRepo,
  UserManagementRepo,
} from '@console/data-access';
import type { AuthSessionState, User } from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminPasswordResetPage } from './admin-password-reset.page';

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
    phase00AdminPasswordReset: {
      panelLabel: 'Admin password reset',
      title: 'Admin password reset',
      subtitle: 'Send a reset email to a target account.',
      tag: 'Admin',
      submitting: 'Sending reset email…',
      ackTitle: 'Reset email requested',
      ackDescription: 'If the account exists, reset instructions have been sent.',
      backToConsole: 'Back to Console',
      email: 'Target account email',
      emailHint: 'Enter the email of the account to reset.',
      emailError: 'Enter a valid email address.',
      genericNotice: 'This works whether or not the account exists.',
      serviceUnavailable: 'Service unavailable, try again later.',
      rateLimited: 'Too many requests. Try again later.',
      genericFailure: 'Unable to send the reset email. Try again.',
      cooldown: 'Try again in {{seconds}} seconds.',
      timedOut: 'The request timed out. Check your connection and try again.',
      submit: 'Send Reset Email',
      backToSignIn: 'Back to Sign In',
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedAdminResetPage {
  form: any;
  submitting: any;
  acknowledged: any;
  failure: any;
  timedOut: any;
  cooldownSeconds: any;
  deniedCode: any;
  submit(event: Event): Promise<void>;
  goToConsole(): void;
  goToSignIn(): void;
}

function setup(overrides: Record<string, any> = {}) {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  const repo = {
    initiateAdminPasswordReset: vi.fn(),
    readSession: vi.fn(),
    ...overrides,
  };
  const users = { list: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: Phase00AuthRepo, useValue: repo },
      { provide: UserManagementRepo, useValue: users },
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
  return { repo, users, navigateByUrl, store };
}

function createPage(): TestedAdminResetPage {
  return TestBed.runInInjectionContext(
    () => new AdminPasswordResetPage(),
  ) as unknown as TestedAdminResetPage;
}

function fill(page: TestedAdminResetPage, email: string): void {
  page.form.controls.email.setValue(email);
}

function submitEvent(): SubmitEvent {
  return { preventDefault: vi.fn() } as unknown as SubmitEvent;
}

const targetUser = { id: 'u-1', email: 'target@example.com' } as User;

describe('AdminPasswordResetPage', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves the target and triggers a reset with a stable idempotency key', async () => {
    const list = vi.fn().mockResolvedValue([targetUser]);
    const initiateAdminPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: { accepted: true },
    });
    const { repo, users, navigateByUrl } = setup({
      initiateAdminPasswordReset,
    });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'target@example.com');
    await page.submit(submitEvent());

    expect(list).toHaveBeenCalledWith(
      { search: 'target@example.com' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(initiateAdminPasswordReset).toHaveBeenCalledWith(
      {
        targetUserId: 'u-1',
        idempotencyKey: expect.any(String),
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(page.acknowledged()).toBe(true);
    expect(page.form.controls.email.value).toBe('');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('shows the same acknowledgment for an unknown account without sending', async () => {
    const list = vi.fn().mockResolvedValue([]);
    const initiateAdminPasswordReset = vi.fn();
    const { repo, users } = setup({ initiateAdminPasswordReset });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'missing@example.com');
    await page.submit(submitEvent());

    expect(initiateAdminPasswordReset).not.toHaveBeenCalled();
    expect(page.acknowledged()).toBe(true);
    expect(page.failure()).toBeNull();
  });

  it('shows SERVICE_UNAVAILABLE when the directory is unavailable', async () => {
    const list = vi.fn().mockRejectedValue(new Error('offline'));
    const initiateAdminPasswordReset = vi.fn();
    const { repo, users } = setup({ initiateAdminPasswordReset });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'target@example.com');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('SERVICE_UNAVAILABLE');
    expect(page.acknowledged()).toBe(false);
    expect(initiateAdminPasswordReset).not.toHaveBeenCalled();
  });

  it('transitions SESSION_EXPIRED to EXPIRED instead of clearing/navigating (panel path)', async () => {
    const list = vi.fn().mockResolvedValue([targetUser]);
    const initiateAdminPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_EXPIRED' },
    });
    const { repo, users, navigateByUrl, store } = setup({
      initiateAdminPasswordReset,
    });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'target@example.com');
    await page.submit(submitEvent());

    expect(page.acknowledged()).toBe(false);
    expect(store.session()?.status).toBe('EXPIRED');
    expect(store.session()?.email).toBe('admin@example.com');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('transitions SESSION_REVOKED to REVOKED instead of clearing/navigating (panel path)', async () => {
    const list = vi.fn().mockResolvedValue([targetUser]);
    const initiateAdminPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_REVOKED' },
    });
    const { users, navigateByUrl, store } = setup({
      initiateAdminPasswordReset,
    });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'target@example.com');
    await page.submit(submitEvent());

    expect(store.session()?.status).toBe('REVOKED');
    expect(store.session()?.email).toBe('admin@example.com');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('UNAUTHENTICATED clears the store and returns to sign-in', async () => {
    const list = vi.fn().mockResolvedValue([targetUser]);
    const initiateAdminPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'UNAUTHENTICATED' },
    });
    const { users, navigateByUrl, store } = setup({
      initiateAdminPasswordReset,
    });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'target@example.com');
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
      const list = vi.fn().mockResolvedValue([targetUser]);
      const initiateAdminPasswordReset = vi
        .fn()
        .mockResolvedValueOnce({ outcome: 'FAILED', error: { code } })
        .mockResolvedValue({ outcome: 'SUCCEEDED', value: { accepted: true } });
      const { users, navigateByUrl, store } = setup({
        initiateAdminPasswordReset,
      });
      (users as any).list = list;
      const page = createPage();

      fill(page, 'target@example.com');
      await page.submit(submitEvent());

      expect(page.deniedCode()).toBe(code);
      expect(store.session()?.status).toBe('ACTIVE');
      expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');

      // Terminal: a further submit must not re-attempt authorization.
      await page.submit(submitEvent());
      expect(initiateAdminPasswordReset).toHaveBeenCalledTimes(1);
      expect(page.deniedCode()).toBe(code);
      expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
    },
  );

  it('enters a cooldown on RATE_LIMITED and re-enables submit when it elapses', async () => {
    vi.useFakeTimers();
    const list = vi.fn().mockResolvedValue([targetUser]);
    const initiateAdminPasswordReset = vi
      .fn()
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'RATE_LIMITED', retryAfterSeconds: 30 },
      })
      .mockResolvedValue({ outcome: 'SUCCEEDED', value: { accepted: true } });
    const { repo, users } = setup({ initiateAdminPasswordReset });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'target@example.com');
    await page.submit(submitEvent());

    expect(page.failure()?.code).toBe('RATE_LIMITED');
    expect(page.cooldownSeconds()).toBe(30);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(page.cooldownSeconds()).toBe(0);
    await page.submit(submitEvent());
    expect(initiateAdminPasswordReset).toHaveBeenCalledTimes(2);
  });

  it('reports a timeout and does not acknowledge', async () => {
    vi.useFakeTimers();
    const list = vi.fn().mockResolvedValue([targetUser]);
    let rejectAttempt!: (reason: unknown) => void;
    const initiateAdminPasswordReset = vi.fn(
      (_input: unknown, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          rejectAttempt = reject;
        }),
    );
    const { repo, users } = setup({ initiateAdminPasswordReset });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'target@example.com');
    const pending = page.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(15_000);
    rejectAttempt(new DOMException('Aborted', 'AbortError'));
    await pending;

    expect(page.timedOut()).toBe(true);
    expect(page.acknowledged()).toBe(false);
  });

  it('guards duplicate submit while a request is in flight', async () => {
    let resolveInitiate!: (value: any) => void;
    const list = vi.fn().mockResolvedValue([targetUser]);
    const initiateAdminPasswordReset = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveInitiate = resolve;
        }),
    );
    const { repo, users } = setup({ initiateAdminPasswordReset });
    (users as any).list = list;
    const page = createPage();

    fill(page, 'target@example.com');
    const first = page.submit(submitEvent());
    await Promise.resolve();
    await Promise.resolve();
    expect(list).toHaveBeenCalledTimes(1);
    expect(initiateAdminPasswordReset).toHaveBeenCalledTimes(1);

    const second = page.submit(submitEvent());
    await Promise.resolve();
    await Promise.resolve();
    expect(initiateAdminPasswordReset).toHaveBeenCalledTimes(1);

    resolveInitiate({ outcome: 'SUCCEEDED', value: { accepted: true } });
    await Promise.all([first, second]);
    expect(initiateAdminPasswordReset).toHaveBeenCalledTimes(1);
  });

  it('never exposes a password or reset link and shows the generic ack', async () => {
    const list = vi.fn().mockResolvedValue([targetUser]);
    const initiateAdminPasswordReset = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: { accepted: true },
    });
    const { repo, users } = setup({ initiateAdminPasswordReset });
    (users as any).list = list;

    const fixture = TestBed.createComponent(AdminPasswordResetPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as TestedAdminResetPage;
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('input[type="password"]')).toBeNull();
    expect(el.querySelector('a[href*="reset"]')).toBeNull();
    expect(el.textContent).not.toContain('password_reset');

    fill(page, 'target@example.com');
    await page.submit(submitEvent());
    fixture.detectChanges();
    expect(el.textContent).toContain('Reset email requested');
  });

  it('focuses the email field on init', async () => {
    setup({});
    const fixture = TestBed.createComponent(AdminPasswordResetPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const email = fixture.nativeElement.querySelector(
      'input[formcontrolname="email"]',
    ) as HTMLInputElement;
    expect(document.activeElement).toBe(email);
  });
});

function storeSessionNull(): boolean {
  return TestBed.inject(AuthSessionStore).session() === null;
}