import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTransloco } from '@jsverse/transloco';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type {
  ActiveSessionState,
  MfaPendingSessionState,
} from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BootstrapPage } from './bootstrap.page';

const NOW = Date.now();

const mfaSession = {
  status: 'MFA_PENDING',
  id: 'phase00-mfa-1',
  userId: 'bootstrap-admin',
  email: 'admin@example.com',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  mfaChallengeExpiresAt: new Date(NOW + 5 * 60_000).toISOString(),
} as MfaPendingSessionState;

const activeSession = {
  status: 'ACTIVE',
  id: 'phase00-active-1',
  actor: {
    scope: 'GLOBAL',
    userId: 'bootstrap-admin',
    email: 'admin@example.com',
    workspaceId: null,
    workspaceRole: null,
  },
  activeWorkspaceId: null,
  authenticatedAt: new Date(NOW - 30_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW).toISOString(),
} as ActiveSessionState;

const bootstrapState = {
  status: 'COMPLETED',
  completedAt: new Date(NOW).toISOString(),
  completedByUserId: 'bootstrap-admin',
};

const bootstrapStateResult = { outcome: 'SUCCEEDED', value: bootstrapState };
const mfaPendingResult = { outcome: 'MFA_PENDING', session: mfaSession };
const enrolledResult = {
  outcome: 'SUCCEEDED',
  value: {
    userId: 'bootstrap-admin',
    status: 'ENROLLED',
    enrolledAt: new Date(NOW).toISOString(),
    updatedAt: new Date(NOW).toISOString(),
  },
};
const activeResult = { outcome: 'AUTHENTICATED', session: activeSession };

const bootstrapStrings = {
  panelLabel: 'First admin bootstrap',
  title: 'Bootstrap Admin',
  subtitle: 'One-time operator path to create the first platform admin.',
  tag: 'BOOTSTRAP',
  bootstrapping: 'Bootstrapping admin…',
  email: 'Operator email',
  emailHint: 'This address becomes the first platform admin account.',
  emailError: 'Enter a valid email address.',
  password: 'Password',
  confirmPassword: 'Confirm password',
  passwordError: 'Enter at least 6 characters.',
  mismatch: 'The passwords do not match.',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  submit: 'Bootstrap Admin',
  unavailableTitle: 'Bootstrap unavailable',
  unavailableDescription:
    'Bootstrap is already complete and this path is permanently disabled. Sign in with the platform admin account instead.',
  serviceUnavailable: 'Service unavailable, try again later.',
  rateLimited: 'Too many attempts. Try again later.',
  cooldown: 'Try again in {{seconds}} seconds.',
  genericFailure: 'Unable to bootstrap the admin. Try again.',
  timedOut: 'The request timed out. Check your connection and try again.',
  staleForm: 'A previous entry was cleared. Enter it again.',
  backToSignIn: 'Back to Sign In',
  returnToSignIn: 'Return to Sign In',
  signedInAs: 'Bootstrapped as',
  enrollTitle: 'Enroll your authenticator',
  enrollDescription:
    'Enter the 6-digit code from your authenticator app to enroll it and finish creating the first admin.',
  code: 'Authentication code',
  codeAria: '6-digit authentication code',
  codeHint: 'Enter the 6-digit code from your authenticator app.',
  codeError: 'Enter the 6-digit code.',
  invalidCode: 'Invalid code.',
  enroll: 'Enroll and verify',
  enrolling: 'Enrolling…',
  challengeAnnouncement:
    'Admin created. Enter the 6-digit code from your authenticator app to enroll it.',
};

const unavailableStrings = {
  status: 'Service unavailable',
  title: 'Service unavailable',
  description:
    'You are offline. The session is unchanged; try again when connection is restored.',
  announcement:
    'Service unavailable. The session is unchanged; try again when connection is restored.',
};

const enJson = {
  auth: {
    phase00Bootstrap: bootstrapStrings,
    phase00Unavailable: unavailableStrings,
  },
  shell: {
    auth: {
      phase00Bootstrap: bootstrapStrings,
      phase00Unavailable: unavailableStrings,
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedBootstrapPage {
  form: any;
  totpForm: any;
  step: any;
  submitting: any;
  bootstrapClosed: any;
  failure: any;
  mismatch: any;
  timedOut: any;
  staleForm: any;
  cooldownSeconds: any;
  busy: any;
  session: any;
  submit(event: Event): Promise<void>;
  submitTotp(event: Event): Promise<void>;
  goToSignIn(): void;
  togglePassword(): void;
  toggleConfirm(): void;
}

function setup(overrides: Record<string, any> = {}) {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  const repo = {
    bootstrapFirstAdmin: vi.fn(),
    signIn: vi.fn(),
    enrollTotp: vi.fn(),
    verifyTotpChallenge: vi.fn(),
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

function createFixture() {
  const fixture = TestBed.createComponent(BootstrapPage);
  fixture.detectChanges();
  return fixture;
}

function page(fixture: ReturnType<typeof createFixture>): TestedBootstrapPage {
  const inst = fixture.componentInstance as any;
  return {
    form: inst.form,
    totpForm: inst.totpForm,
    step: inst.step,
    submitting: inst.submitting,
    bootstrapClosed: inst.bootstrapClosed,
    failure: inst.failure,
    mismatch: inst.mismatch,
    timedOut: inst.timedOut,
    staleForm: inst.staleForm,
    cooldownSeconds: inst.cooldownSeconds,
    busy: inst.busy,
    session: inst.session,
    submit: (event: Event) => inst.submitCredentials(event),
    submitTotp: (event: Event) => inst.submitTotp(event),
    goToSignIn: inst.goToSignIn,
    togglePassword: inst.togglePassword,
    toggleConfirm: inst.toggleConfirm,
  };
}

function fillCredentials(
  p: TestedBootstrapPage,
  password: string,
  confirm = password,
): void {
  p.form.controls.email.setValue('admin@example.com');
  p.form.controls.password.setValue(password);
  p.form.controls.confirmPassword.setValue(confirm);
}

function fillTotp(p: TestedBootstrapPage, code: string): void {
  p.totpForm.controls.code.setValue(code);
}

function submitEvent(): SubmitEvent {
  return { preventDefault: vi.fn() } as unknown as SubmitEvent;
}

async function reachEnrollmentStep(
  fixture: ReturnType<typeof createFixture>,
  p: TestedBootstrapPage,
  repo: {
    bootstrapFirstAdmin: any;
    signIn: any;
  },
): Promise<void> {
  repo.bootstrapFirstAdmin.mockResolvedValue(bootstrapStateResult);
  repo.signIn.mockResolvedValue(mfaPendingResult);
  fillCredentials(p, 'bootstrap-pass');
  await p.submit(submitEvent());
  fixture.detectChanges();
}

describe('BootstrapPage', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the credentials form for an UNAUTHENTICATED operator', () => {
    setup();
    const fixture = createFixture();
    const p = page(fixture);
    const el = fixture.nativeElement as HTMLElement;

    expect(p.step()).toBe('credentials');
    expect(p.bootstrapClosed()).toBe(false);
    expect(el.querySelectorAll('input[type="email"]').length).toBe(1);
    expect(el.querySelectorAll('input[type="password"]').length).toBe(2);
    expect(el.querySelectorAll('input[maxlength="6"]').length).toBe(0);
    const submit = el.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submit.disabled).toBe(false);
    expect(el.textContent).not.toContain('Bootstrap unavailable');
    expect(p.form.controls.email.value).toBe('');
    expect(p.form.controls.password.value).toBe('');
    expect(p.form.controls.confirmPassword.value).toBe('');
  });

  it('bootstraps, signs in, enrolls TOTP, stores the ACTIVE session and navigates to /console', async () => {
    const { repo, navigateByUrl, store } = setup();
    const fixture = createFixture();
    const p = page(fixture);

    repo.bootstrapFirstAdmin.mockResolvedValue(bootstrapStateResult);
    repo.signIn.mockResolvedValue(mfaPendingResult);
    repo.enrollTotp.mockResolvedValue(enrolledResult);
    repo.verifyTotpChallenge.mockResolvedValue(activeResult);

    fillCredentials(p, 'bootstrap-pass');
    await p.submit(submitEvent());

    // Boundary shape: the bootstrap operation takes email/password/key only;
    // the TOTP code is never part of bootstrapFirstAdmin.
    expect(repo.bootstrapFirstAdmin).toHaveBeenCalledWith(
      {
        email: 'admin@example.com',
        password: 'bootstrap-pass',
        idempotencyKey: expect.any(String),
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(repo.bootstrapFirstAdmin.mock.calls[0][0]).not.toHaveProperty(
      'totpCode',
    );

    expect(p.step()).toBe('totp');
    expect(store.session()).toEqual(mfaSession);
    expect(p.form.controls.password.value).toBe('');
    expect(p.form.controls.confirmPassword.value).toBe('');

    fillTotp(p, '123456');
    await p.submitTotp(submitEvent());

    expect(repo.enrollTotp).toHaveBeenCalledWith(
      {
        sessionId: 'phase00-mfa-1',
        code: '123456',
        idempotencyKey: expect.any(String),
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(repo.verifyTotpChallenge).toHaveBeenCalledWith(
      { sessionId: 'phase00-mfa-1', code: '123456' },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(store.session()).toEqual(activeSession);
    expect(navigateByUrl).toHaveBeenCalledWith('/console');
    expect(p.totpForm.controls.code.value).toBe('');
  });

  it.each(['CONFLICT', 'FORBIDDEN'])(
    'renders the terminal unavailable EmptyState for %s with no retry',
    async (code) => {
      const { repo, navigateByUrl, store } = setup();
      const fixture = createFixture();
      const p = page(fixture);
      repo.bootstrapFirstAdmin.mockResolvedValue({
        outcome: 'FAILED',
        error: { code },
      });

      fillCredentials(p, 'bootstrap-pass');
      await p.submit(submitEvent());
      fixture.detectChanges();

      expect(p.bootstrapClosed()).toBe(true);
      expect(p.failure()).toBeNull();
      expect(p.step()).toBe('credentials');
      expect(store.session()).toBeNull();
      expect(navigateByUrl).not.toHaveBeenCalledWith('/console');
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        'Bootstrap unavailable',
      );
      expect(
        (fixture.nativeElement as HTMLElement).querySelector('form'),
      ).toBeNull();
    },
  );

  it('blocks submission when password and confirm differ', async () => {
    const { repo } = setup();
    const fixture = createFixture();
    const p = page(fixture);

    fillCredentials(p, 'bootstrap-pass', 'different');
    await p.submit(submitEvent());

    expect(p.mismatch()).toBe(true);
    expect(repo.bootstrapFirstAdmin).not.toHaveBeenCalled();
  });

  it('stays on SERVICE_UNAVAILABLE with unavailable copy, no session, and reuses the key on retry', async () => {
    vi.useFakeTimers();
    const { repo, navigateByUrl, store } = setup();
    const fixture = createFixture();
    const p = page(fixture);

    repo.bootstrapFirstAdmin
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'SERVICE_UNAVAILABLE' },
      })
      .mockResolvedValue(bootstrapStateResult);
    repo.signIn.mockResolvedValue(mfaPendingResult);

    fillCredentials(p, 'bootstrap-pass');
    await p.submit(submitEvent());
    fixture.detectChanges();

    expect(p.failure()?.code).toBe('SERVICE_UNAVAILABLE');
    expect(p.bootstrapClosed()).toBe(false);
    expect(p.step()).toBe('credentials');
    expect(store.session()).toBeNull();
    expect(navigateByUrl).not.toHaveBeenCalledWith('/console');
    expect(p.form.controls.password.value).toBe('');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Service unavailable',
    );

    fillCredentials(p, 'bootstrap-pass');
    await p.submit(submitEvent());
    expect(repo.bootstrapFirstAdmin).toHaveBeenCalledTimes(2);
    expect(
      repo.bootstrapFirstAdmin.mock.calls[0][0].idempotencyKey,
    ).toBe(repo.bootstrapFirstAdmin.mock.calls[1][0].idempotencyKey);
    expect(p.step()).toBe('totp');
  });

  it('shows a RATE_LIMITED cooldown and reuses the bootstrap key on retry', async () => {
    vi.useFakeTimers();
    const { repo, navigateByUrl } = setup();
    const fixture = createFixture();
    const p = page(fixture);

    repo.bootstrapFirstAdmin
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'RATE_LIMITED', retryAfterSeconds: 30 },
      })
      .mockResolvedValue(bootstrapStateResult);
    repo.signIn.mockResolvedValue(mfaPendingResult);

    fillCredentials(p, 'bootstrap-pass');
    await p.submit(submitEvent());

    expect(p.cooldownSeconds()).toBe(30);
    expect(p.busy()).toBe(true);
    expect(p.step()).toBe('credentials');

    await vi.advanceTimersByTimeAsync(30_000);
    expect(p.cooldownSeconds()).toBe(0);
    expect(p.busy()).toBe(false);

    fillCredentials(p, 'bootstrap-pass');
    await p.submit(submitEvent());
    expect(repo.bootstrapFirstAdmin).toHaveBeenCalledTimes(2);
    expect(
      repo.bootstrapFirstAdmin.mock.calls[0][0].idempotencyKey,
    ).toBe(repo.bootstrapFirstAdmin.mock.calls[1][0].idempotencyKey);
    expect(p.step()).toBe('totp');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/console');
  });

  it('guards duplicate submit while bootstrapping is in flight', async () => {
    let resolveAttempt!: (value: any) => void;
    const { repo } = setup();
    const fixture = createFixture();
    const p = page(fixture);

    repo.bootstrapFirstAdmin.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAttempt = resolve;
        }),
    );
    repo.signIn.mockResolvedValue(mfaPendingResult);

    fillCredentials(p, 'bootstrap-pass');
    const first = p.submit(submitEvent());
    const second = p.submit(submitEvent());
    expect(repo.bootstrapFirstAdmin).toHaveBeenCalledTimes(1);

    resolveAttempt(bootstrapStateResult);
    await Promise.all([first, second]);
    expect(repo.bootstrapFirstAdmin).toHaveBeenCalledTimes(1);
    expect(p.step()).toBe('totp');
  });

  it('reports a timeout, clears secrets, and reuses the key on retry', async () => {
    vi.useFakeTimers();
    const { repo, store } = setup();
    const fixture = createFixture();
    const p = page(fixture);

    repo.bootstrapFirstAdmin
      .mockImplementationOnce(
        (_input: unknown, options: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            options.signal.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            );
          }),
      )
      .mockResolvedValue(bootstrapStateResult);
    repo.signIn.mockResolvedValue(mfaPendingResult);

    fillCredentials(p, 'bootstrap-pass');
    const pending = p.submit(submitEvent());
    await vi.advanceTimersByTimeAsync(15_000);
    await pending;

    expect(p.timedOut()).toBe(true);
    expect(p.form.controls.password.value).toBe('');
    expect(p.form.controls.confirmPassword.value).toBe('');
    expect(store.session()).toBeNull();

    fillCredentials(p, 'bootstrap-pass');
    await p.submit(submitEvent());
    expect(repo.bootstrapFirstAdmin).toHaveBeenCalledTimes(2);
    expect(
      repo.bootstrapFirstAdmin.mock.calls[0][0].idempotencyKey,
    ).toBe(repo.bootstrapFirstAdmin.mock.calls[1][0].idempotencyKey);
    expect(p.step()).toBe('totp');
  });

  it('stays on enrollment for a wrong code, clears it, and retains the MFA_PENDING session', async () => {
    const { repo, store, navigateByUrl } = setup();
    const fixture = createFixture();
    const p = page(fixture);
    await reachEnrollmentStep(fixture, p, repo);

    repo.enrollTotp.mockResolvedValue(enrolledResult);
    repo.verifyTotpChallenge.mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_OR_EXPIRED_PROOF' },
    });

    fillTotp(p, '000000');
    await p.submitTotp(submitEvent());
    fixture.detectChanges();

    expect(p.step()).toBe('totp');
    expect(p.failure()?.code).toBe('INVALID_OR_EXPIRED_PROOF');
    expect(p.totpForm.controls.code.value).toBe('');
    expect(store.session()).toEqual(mfaSession);
    expect(navigateByUrl).not.toHaveBeenCalledWith('/console');
    expect(navigateByUrl).not.toHaveBeenCalledWith('/auth/sign-in');
  });

  it('stays on enrollment when enrollTotp fails and does not verify', async () => {
    const { repo, store } = setup();
    const fixture = createFixture();
    const p = page(fixture);
    await reachEnrollmentStep(fixture, p, repo);

    repo.enrollTotp.mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'INVALID_OR_EXPIRED_PROOF' },
    });

    fillTotp(p, '123456');
    await p.submitTotp(submitEvent());

    expect(repo.verifyTotpChallenge).not.toHaveBeenCalled();
    expect(p.failure()?.code).toBe('INVALID_OR_EXPIRED_PROOF');
    expect(p.totpForm.controls.code.value).toBe('');
    expect(store.session()).toEqual(mfaSession);
  });

  it('stays on enrollment with unavailable copy when verifyTotpChallenge is offline', async () => {
    const { repo, store, navigateByUrl } = setup();
    const fixture = createFixture();
    const p = page(fixture);
    await reachEnrollmentStep(fixture, p, repo);

    repo.enrollTotp.mockResolvedValue(enrolledResult);
    repo.verifyTotpChallenge.mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });

    fillTotp(p, '123456');
    await p.submitTotp(submitEvent());
    fixture.detectChanges();

    expect(p.failure()?.code).toBe('SERVICE_UNAVAILABLE');
    expect(p.totpForm.controls.code.value).toBe('');
    expect(store.session()).toEqual(mfaSession);
    expect(navigateByUrl).not.toHaveBeenCalledWith('/console');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Service unavailable',
    );
  });

  it('navigates to sign-in and clears the session when the TOTP session ends', async () => {
    const { repo, store, navigateByUrl } = setup();
    const fixture = createFixture();
    const p = page(fixture);
    await reachEnrollmentStep(fixture, p, repo);

    repo.enrollTotp.mockResolvedValue(enrolledResult);
    repo.verifyTotpChallenge.mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SESSION_REVOKED' },
    });

    fillTotp(p, '123456');
    await p.submitTotp(submitEvent());

    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('accessibility: initial focus, keyboard order, reveals, and live region', () => {
    setup();
    const fixture = createFixture();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const email = el.querySelector(
      'input[formcontrolname="email"]',
    ) as HTMLInputElement;
    const password = el.querySelector(
      'input[formcontrolname="password"]',
    ) as HTMLInputElement;
    const confirm = el.querySelector(
      'input[formcontrolname="confirmPassword"]',
    ) as HTMLInputElement;
    expect(email).toBeTruthy();
    expect(email.hasAttribute('cdkfocusinitial')).toBe(true);
    expect(document.activeElement).toBe(email);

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
      focusables.indexOf(confirm),
    );
  });

  it('moves focus to the TOTP code when the enrollment step opens', async () => {
    const { repo } = setup();
    const fixture = createFixture();
    const p = page(fixture);
    await reachEnrollmentStep(fixture, p, repo);
    fixture.detectChanges();
    await fixture.whenStable();

    const code = fixture.nativeElement.querySelector(
      'input[formcontrolname="code"]',
    ) as HTMLInputElement;
    expect(code).toBeTruthy();
    expect(code.hasAttribute('cdkfocusinitial')).toBe(true);
    expect(document.activeElement).toBe(code);
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        'input[type="password"]',
      ).length,
    ).toBe(0);
  });

  it('resumes enrollment when an MFA_PENDING session already exists', () => {
    setup();
    const store = TestBed.inject(AuthSessionStore);
    store.set(mfaSession);
    const fixture = createFixture();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(
      el.querySelectorAll('input[type="password"]').length,
    ).toBe(0);
    const code = el.querySelector(
      'input[formcontrolname="code"]',
    ) as HTMLInputElement;
    expect(code).toBeTruthy();
    expect(document.activeElement).toBe(code);
  });

  it('reports a stale attempt when a previous entry marker exists', () => {
    setup();
    globalThis.sessionStorage.setItem('pos.auth.bootstrap.attempt', '1');
    const fixture = createFixture();
    const p = page(fixture);

    expect(p.staleForm()).toBe(true);
    expect(
      globalThis.sessionStorage.getItem('pos.auth.bootstrap.attempt'),
    ).toBeNull();
  });
});