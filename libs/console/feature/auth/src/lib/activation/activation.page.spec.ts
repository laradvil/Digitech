import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTransloco } from '@jsverse/transloco';
import {
  AuthSessionStore,
  Phase00AuthRepo,
  RepoError,
} from '@console/data-access';
import type { AuthSessionState } from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ActivationPage } from './activation.page';

const NOW = Date.now();

const activeSession = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor: {
    scope: 'WORKSPACE',
    userId: 'user-1',
    email: 'new@example.com',
    workspaceId: 'ws-default',
    workspaceRole: 'CASHIER',
  },
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW).toISOString(),
} as AuthSessionState;

const enJson = {
  auth: {
    phase00Activation: {
      panelLabel: 'Account activation',
      title: 'Activate Account',
      subtitle: 'Set your password to accept the invitation.',
      tag: 'INVITATION',
      activating: 'Activating account…',
      boundEmail: 'Invited email',
      boundEmailHint: 'The invitation is bound to this address.',
      password: 'Password',
      confirmPassword: 'Confirm password',
      passwordError: 'Enter at least 6 characters.',
      mismatch: 'The passwords do not match.',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      submit: 'Activate Account',
      invalidTitle: 'Invalid or expired invitation',
      invalidDescription:
        'This invitation link is no longer valid. Ask the person who invited you for a new invitation.',
      serviceUnavailable: 'Service unavailable, try again later.',
      rateLimited: 'Too many attempts. Try again later.',
      cooldown: 'Try again in {{seconds}} seconds.',
      genericFailure: 'Unable to activate the account. Try again.',
      timedOut: 'The request timed out. Check your connection and try again.',
      staleForm: 'A previous password entry was cleared for this new invitation.',
      backToSignIn: 'Back to Sign In',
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
  shell: {
    auth: {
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

interface TestedActivationPage {
  form: any;
  submitting: any;
  invalidInvitation: any;
  failure: any;
  mismatch: any;
  timedOut: any;
  staleForm: any;
  cooldownSeconds: any;
  showPassword: any;
  showConfirm: any;
  hasInvitation: any;
  busy: any;
  submit(event: Event): Promise<void>;
  goToSignIn(): void;
  togglePassword(): void;
  toggleConfirm(): void;
}

function setup(overrides: Record<string, any> = {}) {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  const repo = {
    consumeInvitation: vi.fn(),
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

function createFixture(token: string, email: string) {
  const fixture = TestBed.createComponent(ActivationPage);
  fixture.componentRef.setInput('token', token);
  fixture.componentRef.setInput('email', email);
  fixture.detectChanges();
  return fixture;
}

function page(fixture: ReturnType<typeof createFixture>): TestedActivationPage {
  return fixture.componentInstance as unknown as TestedActivationPage;
}

function fill(
  p: TestedActivationPage,
  password: string,
  confirm = password,
): void {
  p.form.controls.password.setValue(password);
  p.form.controls.confirmPassword.setValue(confirm);
}

function submitEvent(): SubmitEvent {
  return { preventDefault: vi.fn() } as unknown as SubmitEvent;
}

const TOKEN = 'invitation-token';
const EMAIL = 'new@example.com';

describe('ActivationPage', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the read-only bound email and password/confirm fields, or a terminal EmptyState without a token', () => {
    setup({ consumeInvitation: vi.fn() });
    const fixture = createFixture(TOKEN, EMAIL);
    const p = page(fixture);
    const el = fixture.nativeElement as HTMLElement;

    expect(p.hasInvitation()).toBe(true);
    const emailInput = el.querySelector('input[type="email"]') as HTMLInputElement;
    expect(emailInput.value).toBe(EMAIL);
    expect(emailInput.readOnly).toBe(true);
    expect(el.querySelectorAll('input[type="password"]').length).toBe(2);
    expect((el.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(
      false,
    );

    const empty = createFixture('', '');
    const emptyPage = page(empty);
    expect(emptyPage.hasInvitation()).toBe(false);
    expect((empty.nativeElement as HTMLElement).textContent).toContain(
      'Invalid or expired invitation',
    );
  });

  it('consumes a valid invitation, stores the ACTIVE session and navigates to /console', async () => {
    const consumeInvitation = vi.fn().mockResolvedValue({
      outcome: 'SUCCEEDED',
      value: activeSession,
    });
    const { repo, navigateByUrl, store } = setup({ consumeInvitation });
    const fixture = createFixture(TOKEN, EMAIL);
    const p = page(fixture);

    fill(p, 'new-password');
    await p.submit(submitEvent());

    expect(consumeInvitation).toHaveBeenCalledWith(
      {
        invitationToken: TOKEN,
        email: EMAIL,
        password: 'new-password',
        idempotencyKey: expect.any(String),
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(store.session()).toEqual(activeSession);
    expect(navigateByUrl).toHaveBeenCalledWith('/console');
    expect(p.form.controls.password.value).toBe('');
    expect(p.form.controls.confirmPassword.value).toBe('');
  });

  it.each(['INVALID_OR_EXPIRED_PROOF', 'FORBIDDEN', 'CONFLICT'])(
    '%s is a terminal generic invitation error with no retry',
    async (code) => {
      const consumeInvitation = vi.fn().mockResolvedValue({
        outcome: 'FAILED',
        error: { code },
      });
      const { repo, navigateByUrl, store } = setup({ consumeInvitation });
      const fixture = createFixture(TOKEN, EMAIL);
      const p = page(fixture);

      fill(p, 'new-password');
      await p.submit(submitEvent());
      fixture.detectChanges();

      expect(p.invalidInvitation()).toBe(true);
      expect(p.failure()).toBeNull();
      expect(store.session()).toBeNull();
      expect(navigateByUrl).not.toHaveBeenCalledWith('/console');
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        'Invalid or expired invitation',
      );
    },
  );

  it('keeps the screen on SERVICE_UNAVAILABLE with the unavailable copy and no navigation', async () => {
    const consumeInvitation = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { repo, navigateByUrl, store } = setup({ consumeInvitation });
    const fixture = createFixture(TOKEN, EMAIL);
    const p = page(fixture);

    fill(p, 'new-password');
    await p.submit(submitEvent());
    fixture.detectChanges();

    expect(p.failure()?.code).toBe('SERVICE_UNAVAILABLE');
    expect(p.invalidInvitation()).toBe(false);
    expect(store.session()).toBeNull();
    expect(navigateByUrl).not.toHaveBeenCalledWith('/console');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Service unavailable',
    );
  });

  it('shows a RATE_LIMITED cooldown and reuses the idempotency key on retry', async () => {
    vi.useFakeTimers();
    const consumeInvitation = vi
      .fn()
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'RATE_LIMITED', retryAfterSeconds: 30 },
      })
      .mockResolvedValue({ outcome: 'SUCCEEDED', value: activeSession });
    const { repo, navigateByUrl } = setup({ consumeInvitation });
    const fixture = createFixture(TOKEN, EMAIL);
    const p = page(fixture);

    fill(p, 'new-password');
    await p.submit(submitEvent());
    expect(p.cooldownSeconds()).toBe(30);
    expect(p.busy()).toBe(true);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(p.cooldownSeconds()).toBe(0);
    expect(p.busy()).toBe(false);

    fill(p, 'new-password');
    await p.submit(submitEvent());
    expect(consumeInvitation).toHaveBeenCalledTimes(2);
    expect(consumeInvitation.mock.calls[0][0].idempotencyKey).toBe(
      consumeInvitation.mock.calls[1][0].idempotencyKey,
    );
    expect(navigateByUrl).toHaveBeenCalledWith('/console');
  });

  it('blocks submission when password and confirm differ', async () => {
    const consumeInvitation = vi.fn();
    const { repo } = setup({ consumeInvitation });
    const fixture = createFixture(TOKEN, EMAIL);
    const p = page(fixture);

    fill(p, 'new-password', 'different');
    await p.submit(submitEvent());

    expect(p.mismatch()).toBe(true);
    expect(consumeInvitation).not.toHaveBeenCalled();
  });

  it('guards duplicate submit while activation is in flight', async () => {
    let resolveAttempt!: (value: any) => void;
    const consumeInvitation = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveAttempt = resolve;
        }),
    );
    const { repo } = setup({ consumeInvitation });
    const fixture = createFixture(TOKEN, EMAIL);
    const p = page(fixture);

    fill(p, 'new-password');
    const first = p.submit(submitEvent());
    const second = p.submit(submitEvent());
    expect(consumeInvitation).toHaveBeenCalledTimes(1);

    resolveAttempt({ outcome: 'SUCCEEDED', value: activeSession });
    await Promise.all([first, second]);
    expect(consumeInvitation).toHaveBeenCalledTimes(1);
  });

  it('reports a timeout, clears the fields, and reuses the idempotency key on retry', async () => {
    vi.useFakeTimers();
    let rejectAttempt!: (reason: unknown) => void;
    const consumeInvitation = vi
      .fn()
      .mockImplementationOnce(
        (_input: unknown, options: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            rejectAttempt = reject;
          }),
      )
      .mockResolvedValue({ outcome: 'SUCCEEDED', value: activeSession });
    const { repo, store } = setup({ consumeInvitation });
    const fixture = createFixture(TOKEN, EMAIL);
    const p = page(fixture);

    fill(p, 'new-password');
    const pending = p.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(15_000);
    rejectAttempt(new DOMException('Aborted', 'AbortError'));
    await pending;

    expect(p.timedOut()).toBe(true);
    expect(p.form.controls.password.value).toBe('');
    expect(store.session()).toBeNull();

    fill(p, 'new-password');
    await p.submit(submitEvent());
    expect(consumeInvitation).toHaveBeenCalledTimes(2);
    expect(consumeInvitation.mock.calls[0][0].idempotencyKey).toBe(
      consumeInvitation.mock.calls[1][0].idempotencyKey,
    );
  });

  it('resets fields and terminal state when a different invitation link loads and reports a stale form', async () => {
    const consumeInvitation = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_OR_EXPIRED_PROOF' },
    });
    const { repo } = setup({ consumeInvitation });
    const fixture = createFixture(TOKEN, EMAIL);
    const p = page(fixture);

    fill(p, 'new-password');
    await p.submit(submitEvent());
    expect(p.invalidInvitation()).toBe(true);

    fixture.componentRef.setInput('token', 'new-token');
    fixture.componentRef.setInput('email', 'other@example.com');
    fixture.detectChanges();

    expect(p.invalidInvitation()).toBe(false);
    expect(p.staleForm()).toBe(true);
    expect(p.form.controls.password.value).toBe('');
    expect(p.form.controls.confirmPassword.value).toBe('');
  });

  it('renders the terminal invalid state for a malformed bound email param without submitting', () => {
    const consumeInvitation = vi.fn();
    setup({ consumeInvitation });
    const fixture = createFixture(TOKEN, 'https://example.test/auth/activation?x=1');
    const p = page(fixture);
    const el = fixture.nativeElement as HTMLElement;

    expect(p.hasInvitation()).toBe(false);
    expect(el.textContent).toContain('Invalid or expired invitation');
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).not.toContain('temporarily unavailable');
    expect(consumeInvitation).not.toHaveBeenCalled();
  });

  it('maps a thrown boundary VALIDATION error to the terminal invalid state, not unavailable', async () => {
    const consumeInvitation = vi
      .fn()
      .mockRejectedValue(new RepoError('VALIDATION', 'Validation failed'));
    setup({ consumeInvitation });
    const p = page(createFixture(TOKEN, EMAIL));

    fill(p, 'new-password');
    await p.submit(submitEvent());

    expect(p.invalidInvitation()).toBe(true);
    expect(p.failure()).toBeNull();
    expect(p.timedOut()).toBe(false);
  });

  it('keeps a thrown transport error on the unavailable outcome', async () => {
    const consumeInvitation = vi
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    setup({ consumeInvitation });
    const p = page(createFixture(TOKEN, EMAIL));

    fill(p, 'new-password');
    await p.submit(submitEvent());

    expect(p.failure()?.code).toBe('SERVICE_UNAVAILABLE');
    expect(p.invalidInvitation()).toBe(false);
    expect(p.timedOut()).toBe(false);
  });

  it('accessibility: focus, reveals with aria-pressed, keyboard order, and live region', async () => {
    setup({ consumeInvitation: vi.fn() });
    const fixture = createFixture(TOKEN, EMAIL);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const el = fixture.nativeElement as HTMLElement;

    const password = el.querySelector(
      'input[formcontrolname="password"]',
    ) as HTMLInputElement;
    expect(password).toBeTruthy();
    expect(password.hasAttribute('cdkfocusinitial')).toBe(true);
    // Programmatic focus alongside the CDK trap is deterministic.
    expect(document.activeElement).toBe(password);

    const toggles = Array.from(el.querySelectorAll('button[aria-pressed]'));
    expect(toggles.length).toBe(2);
    toggles[0].click();
    fixture.detectChanges();
    expect(password.type).toBe('text');
    expect(toggles[0].getAttribute('aria-pressed')).toBe('true');

    const live = el.querySelector('[aria-live="polite"]');
    expect(live).toBeTruthy();

    const focusables = Array.from(el.querySelectorAll('input, button'));
    const submit = el.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(focusables.indexOf(submit)).toBeGreaterThan(
      focusables.indexOf(password),
    );
  });
});