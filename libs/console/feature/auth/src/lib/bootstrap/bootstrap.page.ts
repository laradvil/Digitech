import { A11yModule } from '@angular/cdk/a11y';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router } from '@angular/router';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type {
  AuthFailure,
  AuthOperationError,
  MfaPendingSessionState,
} from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  EmptyState,
  PageHeader,
  PosCyberSurfaceDirective,
  StatusBadge,
} from '@shared/ui-common';

import { RateLimitedOutcome } from '../rate-limited/rate-limited-outcome';
import { UnavailableOutcome } from '../unavailable/unavailable-outcome';

const OPERATION_TIMEOUT_MS = 15_000;
/** Non-sensitive marker only: credentials and the TOTP code are never persisted. */
const STALE_ATTEMPT_KEY = 'pos.auth.bootstrap.attempt';

type BootstrapFailure = AuthFailure | AuthOperationError;
type BootstrapStep = 'credentials' | 'totp';

const SESSION_ENDED_CODES: ReadonlySet<string> = new Set([
  'SESSION_EXPIRED',
  'SESSION_REVOKED',
  'UNAUTHENTICATED',
]);

/**
 * First platform `ADMIN` bootstrap (`FRONTEND-SCREENS.md` §3.4,
 * `FRONTEND-STATE-MACHINE.md` §5.4).
 *
 * One-time restricted operator path on `/auth/bootstrap` (no public route
 * creates an `ADMIN`). `Phase00AuthRepo.bootstrapFirstAdmin` takes only
 * `{email, password, idempotencyKey}` and returns the bootstrap state, not
 * a session, so on success the screen chains `signIn` to obtain the
 * `MFA_PENDING` session and then reuses the §3.2 enrollment flow
 * (`enrollTotp` + `verifyTotpChallenge`) before the `ACTIVE` session is
 * stored and the operator lands on `/console`. A completed bootstrap is
 * terminal: any later attempt renders the permanently-unavailable state.
 * If an `MFA_PENDING` session already exists on entry (e.g. a reload
 * between bootstrap and enrollment, restored by `AuthSessionBootstrap`),
 * the screen resumes the enrollment step instead of re-showing credentials.
 *
 * Email, password and TOTP values are transient: cleared after every
 * attempt and never persisted or logged.
 */
@Component({
  selector: 'pos-console-feature-auth-bootstrap-page',
  templateUrl: './bootstrap.page.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    A11yModule,
    EmptyState,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    PageHeader,
    PosCyberSurfaceDirective,
    ReactiveFormsModule,
    RateLimitedOutcome,
    StatusBadge,
    UnavailableOutcome,
    TranslocoDirective,
  ],
})
export class BootstrapPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);

  private controller: AbortController | null = null;
  private timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  private bootstrapIdempotencyKey: string | null = null;
  private enrollIdempotencyKey: string | null = null;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  private readonly emailInput =
    viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private readonly codeInput =
    viewChild<ElementRef<HTMLInputElement>>('codeInput');

  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected readonly totpForm = this.formBuilder.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  protected readonly step = signal<BootstrapStep>(
    this.store.session()?.status === 'MFA_PENDING' ? 'totp' : 'credentials',
  );
  protected readonly submitting = signal(false);
  protected readonly bootstrapClosed = signal(false);
  protected readonly failure = signal<BootstrapFailure | null>(null);
  protected readonly mismatch = signal(false);
  protected readonly timedOut = signal(false);
  protected readonly staleForm = signal(false);
  protected readonly cooldownSeconds = signal(0);
  protected readonly showPassword = signal(false);
  protected readonly showConfirm = signal(false);

  protected readonly session = computed<MfaPendingSessionState | null>(() => {
    const session = this.store.session();
    return session?.status === 'MFA_PENDING' ? session : null;
  });

  protected readonly busy = computed(
    () =>
      this.submitting() ||
      (!this.bootstrapClosed() && this.cooldownSeconds() > 0),
  );

  constructor() {
    this.restoreStaleAttempt();

    // A reload between bootstrap and enrollment restores the
    // `MFA_PENDING` session asynchronously (AuthSessionBootstrap):
    // follow the authoritative store and resume enrollment rather than
    // re-showing credentials (which would end in the closed outcome).
    effect(() => {
      if (this.session() && !this.bootstrapClosed()) {
        this.step.set('totp');
      }
    });

    // Deterministic initial focus alongside the CDK trap.
    effect(() => {
      if (this.step() === 'credentials' && !this.bootstrapClosed()) {
        this.emailInput()?.nativeElement.focus();
      } else if (this.step() === 'totp') {
        this.codeInput()?.nativeElement.focus();
      }
    });

    this.destroyRef.onDestroy(() => {
      this.controller?.abort();
      this.stopCooldown();
    });
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected toggleConfirm(): void {
    this.showConfirm.update((visible) => !visible);
  }

  protected async submitCredentials(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.busy() || this.bootstrapClosed()) return;
    this.mismatch.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password, confirmPassword } = this.form.getRawValue();
    if (password !== confirmPassword) {
      this.mismatch.set(true);
      return;
    }

    const trimmedEmail = email.trim();
    this.failure.set(null);
    this.timedOut.set(false);
    this.submitting.set(true);
    this.bootstrapIdempotencyKey ??= crypto.randomUUID();

    const controller = this.beginAttempt();
    try {
      const result = await this.auth.bootstrapFirstAdmin(
        {
          email: trimmedEmail,
          password,
          idempotencyKey: this.bootstrapIdempotencyKey,
        },
        { signal: controller.signal },
      );
      // Password values are transient: never retained after an attempt.
      // The local copies above are only used by this in-flight chain.
      this.clearPasswords();

      if (result.outcome === 'FAILED') {
        this.handleCredentialsFailure(result.error);
        return;
      }

      // Bootstrap succeeded once; the boundary returns no session, so sign
      // in with the just-set credentials to obtain the `MFA_PENDING`
      // session for the §3.2 enrollment step. The idempotency key is kept
      // until this yields a session, so a retry after timeout/offline
      // replays the stored bootstrap result instead of hitting CONFLICT.
      const signIn = await this.auth.signIn(
        { email: trimmedEmail, password },
        { signal: controller.signal },
      );
      if (signIn.outcome === 'FAILED') {
        this.handleCredentialsFailure(signIn.error);
        return;
      }

      this.bootstrapIdempotencyKey = null;
      this.store.set(signIn.session);
      if (signIn.outcome === 'AUTHENTICATED') {
        await this.router.navigateByUrl('/console');
        return;
      }
      this.step.set('totp');
    } catch {
      this.clearPasswords();
      this.handleAttemptException(controller);
    } finally {
      this.endAttempt(controller);
    }
  }

  protected async submitTotp(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const session = this.session();
    if (!session) {
      void this.goToSignIn();
      return;
    }
    if (this.totpForm.invalid) {
      this.totpForm.markAllAsTouched();
      return;
    }

    const code = this.totpForm.controls.code.value;
    this.failure.set(null);
    this.timedOut.set(false);
    this.submitting.set(true);
    this.enrollIdempotencyKey ??= crypto.randomUUID();

    const controller = this.beginAttempt();
    try {
      const enrolled = await this.auth.enrollTotp(
        {
          sessionId: session.id,
          code,
          idempotencyKey: this.enrollIdempotencyKey,
        },
        { signal: controller.signal },
      );
      if (enrolled.outcome === 'FAILED') {
        await this.handleTotpFailure(enrolled.error);
        return;
      }

      this.enrollIdempotencyKey = null;
      // The code was accepted as an enrollment proof (§3.2); now complete
      // the challenge with the same transient code.
      const verified = await this.auth.verifyTotpChallenge(
        { sessionId: session.id, code },
        { signal: controller.signal },
      );
      if (verified.outcome === 'AUTHENTICATED') {
        this.totpForm.controls.code.reset('');
        this.clearStaleAttempt();
        this.store.set(verified.session);
        await this.router.navigateByUrl('/console');
        return;
      }
      await this.handleTotpFailure(verified.error);
    } catch {
      this.totpForm.controls.code.reset('');
      this.handleAttemptException(controller);
    } finally {
      this.endAttempt(controller);
    }
  }

  protected goToSignIn(): void {
    void this.router.navigateByUrl('/auth/sign-in');
  }

  private handleCredentialsFailure(error: BootstrapFailure): void {
    switch (error.code) {
      case 'CONFLICT':
      case 'FORBIDDEN':
        // Bootstrap already completed (or the email is registered): the
        // path is permanently disabled, terminal with no retry.
        this.bootstrapClosed.set(true);
        return;
      case 'RATE_LIMITED':
        this.failure.set(error);
        this.markStaleAttempt();
        this.startCooldown(error.retryAfterSeconds ?? 60);
        return;
      default:
        this.failure.set(error);
        this.markStaleAttempt();
    }
  }

  private async handleTotpFailure(
    error: BootstrapFailure,
  ): Promise<void> {
    this.totpForm.controls.code.reset('');
    if (SESSION_ENDED_CODES.has(error.code)) {
      this.clearStaleAttempt();
      this.store.clear();
      await this.router.navigateByUrl('/auth/sign-in');
      return;
    }
    if (error.code === 'RATE_LIMITED') {
      this.failure.set(error);
      this.markStaleAttempt();
      this.startCooldown(error.retryAfterSeconds ?? 60);
      return;
    }
    // INVALID_OR_EXPIRED_PROOF (wrong code) and SERVICE_UNAVAILABLE
    // (offline) stay on the enrollment step with the retained
    // MFA_PENDING session, like §3.2 enrollment failures.
    this.failure.set(error);
    this.markStaleAttempt();
  }

  private handleAttemptException(controller: AbortController): void {
    if (controller.signal.aborted) {
      this.timedOut.set(true);
    } else {
      this.failure.set({ code: 'SERVICE_UNAVAILABLE' });
    }
    this.markStaleAttempt();
  }

  private beginAttempt(): AbortController {
    const controller = new AbortController();
    this.controller = controller;
    this.timeoutHandle = setTimeout(
      () => controller.abort(),
      OPERATION_TIMEOUT_MS,
    );
    return controller;
  }

  private endAttempt(controller: AbortController): void {
    if (this.timeoutHandle !== null) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
    if (this.controller === controller) {
      this.controller = null;
    }
    this.submitting.set(false);
  }

  private clearPasswords(): void {
    this.form.controls.password.reset('');
    this.form.controls.confirmPassword.reset('');
    this.showPassword.set(false);
    this.showConfirm.set(false);
  }

  private startCooldown(seconds: number): void {
    this.stopCooldown();
    this.cooldownSeconds.set(Math.max(0, Math.ceil(seconds)));
    if (this.cooldownSeconds() === 0) return;
    this.cooldownTimer = setInterval(() => {
      const next = this.cooldownSeconds() - 1;
      if (next <= 0) {
        this.cooldownSeconds.set(0);
        this.stopCooldown();
        return;
      }
      this.cooldownSeconds.set(next);
    }, 1000);
  }

  private stopCooldown(): void {
    if (this.cooldownTimer !== null) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }

  private restoreStaleAttempt(): void {
    try {
      if (globalThis.sessionStorage?.getItem(STALE_ATTEMPT_KEY)) {
        this.staleForm.set(true);
        globalThis.sessionStorage.removeItem(STALE_ATTEMPT_KEY);
      }
    } catch {
      // Storage unavailable: stale-form support degrades only.
    }
  }

  private markStaleAttempt(): void {
    try {
      globalThis.sessionStorage?.setItem(STALE_ATTEMPT_KEY, '1');
    } catch {
      // Storage unavailable: stale-form support degrades only.
    }
  }

  private clearStaleAttempt(): void {
    try {
      globalThis.sessionStorage?.removeItem(STALE_ATTEMPT_KEY);
    } catch {
      // Storage unavailable: stale-form support degrades only.
    }
  }
}
