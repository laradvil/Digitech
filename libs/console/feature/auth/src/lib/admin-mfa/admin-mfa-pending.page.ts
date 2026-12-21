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
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router } from '@angular/router';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type {
  AuthFailure,
  AuthOperationError,
  AuthOperationResult,
  AuthSessionState,
  MfaPendingSessionState,
} from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  EmptyState,
  PageHeader,
  PosCyberSurfaceDirective,
  StatusBadge,
} from '@shared/ui-common';

import {
  RateLimitedOutcome,
  RATE_LIMITED_FALLBACK_SECONDS,
} from '../rate-limited/rate-limited-outcome';
import { UnavailableOutcome } from '../unavailable/unavailable-outcome';

const OPERATION_TIMEOUT_MS = 15_000;
const MAX_CHALLENGE_FAILURES = 5;
/** Non-sensitive marker only: the TOTP code itself is never persisted. */
const STALE_ATTEMPT_KEY = 'pos.auth.adminmfa.attempt';

type MfaFailure = AuthFailure | AuthOperationError;
type MfaMode = 'challenge' | 'enrollment';

const SESSION_ENDED_CODES: ReadonlySet<string> = new Set([
  'SESSION_EXPIRED',
  'SESSION_REVOKED',
  'UNAUTHENTICATED',
]);

/**
 * Platform `ADMIN` TOTP challenge/enrollment (`FRONTEND-SCREENS.md` §3.2,
 * `FRONTEND-STATE-MACHINE.md` §5.2).
 *
 * Renders for an `MFA_PENDING` session only (route guard). The 6-digit code
 * is transient and never persisted; verification is online through
 * `Phase00AuthRepo.verifyTotpChallenge`, and first-time admins can complete
 * enrollment through `enrollTotp`.
 */
@Component({
  selector: 'pos-console-feature-auth-admin-mfa-page',
  templateUrl: './admin-mfa-pending.page.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    A11yModule,
    EmptyState,
    MatButtonModule,
    MatFormFieldModule,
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
export class AdminMfaPendingPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private controller: AbortController | null = null;
  /** Incremented on cancel: in-flight attempts must not apply results. */
  private attemptGeneration = 0;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;
  private enrollmentIdempotencyKey: string | null = null;
  private cancelIdempotencyKey: string | null = null;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    code: [
      '',
      [Validators.required, Validators.pattern(/^\d{6}$/)],
    ],
  });

  private readonly codeInput =
    viewChild<ElementRef<HTMLInputElement>>('codeInput');

  protected readonly submitting = signal(false);
  protected readonly enrolling = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly failure = signal<MfaFailure | null>(null);
  protected readonly failureCount = signal(0);
  protected readonly timedOut = signal(false);
  protected readonly staleForm = signal(false);
  protected readonly cooldownSeconds = signal(0);
  protected readonly mode = signal<MfaMode>('challenge');

  protected readonly session = computed<MfaPendingSessionState | null>(
    () => {
      const session = this.store.session();
      return session?.status === 'MFA_PENDING' ? session : null;
    },
  );

  protected readonly email = computed(() => this.session()?.email ?? null);

  protected readonly busy = computed(
    () =>
      this.submitting() || this.enrolling() || this.cooldownSeconds() > 0,
  );

  protected readonly remainingAttempts = computed(() =>
    Math.max(0, MAX_CHALLENGE_FAILURES - this.failureCount()),
  );

  protected readonly primaryLabelKey = computed(() => {
    if (this.mode() === 'enrollment') {
      return this.enrolling()
        ? 'shell.auth.phase00AdminMfa.enrolling'
        : 'shell.auth.phase00AdminMfa.enroll';
    }
    return this.submitting()
      ? 'shell.auth.phase00AdminMfa.verifying'
      : 'shell.auth.phase00AdminMfa.verify';
  });

  constructor() {
    this.restoreStaleAttempt();

    // Deterministic initial focus alongside the CDK trap.
    effect(() => {
      if (this.session()) {
        this.codeInput()?.nativeElement.focus();
      }
    });

    // The store can change underneath the screen (e.g. another tab
    // completed the challenge): follow the authoritative state.
    effect(() => {
      const session = this.store.session();
      if (session?.status === 'ACTIVE') {
        void this.router.navigateByUrl('/console');
      }
    });

    this.destroyRef.onDestroy(() => {
      this.controller?.abort();
      this.stopCooldown();
    });
  }

  protected toggleMode(): void {
    if (this.busy()) return;
    this.failure.set(null);
    this.timedOut.set(false);
    this.mode.update((mode) =>
      mode === 'challenge' ? 'enrollment' : 'challenge',
    );
  }

  protected async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const code = this.form.controls.code.value;
    if (this.mode() === 'enrollment') {
      await this.enroll(code);
      return;
    }
    await this.verify(code);
  }

  private async verify(code: string): Promise<void> {
    const session = this.session();
    if (!session) return;

    this.failure.set(null);
    this.timedOut.set(false);
    this.submitting.set(true);

    const controller = new AbortController();
    this.controller = controller;
    const generation = this.attemptGeneration;
    const timeout = setTimeout(
      () => controller.abort(),
      OPERATION_TIMEOUT_MS,
    );
    try {
      const result = await this.auth.verifyTotpChallenge(
        { sessionId: session.id, code },
        { signal: controller.signal },
      );
      // Cancelled while in flight (explicit cancel): never apply the
      // late result - no store transition, no navigation.
      if (generation !== this.attemptGeneration) return;
      if (result.outcome === 'AUTHENTICATED') {
        this.form.controls.code.reset('');
        this.clearStaleAttempt();
        this.store.set(result.session);
        await this.router.navigateByUrl('/console');
        return;
      }
      await this.handleVerifyFailure(result.error);
    } catch {
      if (controller.signal.aborted) {
        this.timedOut.set(true);
      } else {
        this.failure.set({ code: 'SERVICE_UNAVAILABLE' });
      }
      this.form.controls.code.reset('');
      this.markStaleAttempt();
    } finally {
      clearTimeout(timeout);
      if (this.controller === controller) {
        this.controller = null;
      }
      this.submitting.set(false);
    }
  }

  private async enroll(code: string): Promise<void> {
    const session = this.session();
    if (!session) return;

    this.failure.set(null);
    this.timedOut.set(false);
    this.enrolling.set(true);
    this.enrollmentIdempotencyKey ??= crypto.randomUUID();

    const controller = new AbortController();
    this.controller = controller;
    const generation = this.attemptGeneration;
    const timeout = setTimeout(
      () => controller.abort(),
      OPERATION_TIMEOUT_MS,
    );
    try {
      const result = await this.auth.enrollTotp(
        {
          sessionId: session.id,
          code,
          idempotencyKey: this.enrollmentIdempotencyKey,
        },
        { signal: controller.signal },
      );
      if (generation !== this.attemptGeneration) return;
      if (result.outcome === 'SUCCEEDED') {
        this.enrollmentIdempotencyKey = null;
        // The code was accepted as an enrollment proof; now complete the
        // challenge with the same code.
        this.mode.set('challenge');
        await this.verify(code);
        return;
      }
      await this.handleEnrollFailure(result.error);
    } catch {
      if (controller.signal.aborted) {
        this.timedOut.set(true);
      } else {
        this.failure.set({ code: 'SERVICE_UNAVAILABLE' });
      }
      this.form.controls.code.reset('');
      this.markStaleAttempt();
    } finally {
      clearTimeout(timeout);
      if (this.controller === controller) {
        this.controller = null;
      }
      this.enrolling.set(false);
    }
  }

  protected async cancel(): Promise<void> {
    if (this.cancelling()) return;
    this.cancelling.set(true);
    // Navigation interruption (§6.6): abort any in-flight attempt and
    // invalidate its generation so a late result cannot transition
    // the session or navigate after the explicit exit.
    this.attemptGeneration += 1;
    this.controller?.abort();
    const session = this.session();
    this.cancelIdempotencyKey ??= crypto.randomUUID();
    try {
      if (session) {
        await this.auth.signOut({
          sessionId: session.id,
          idempotencyKey: this.cancelIdempotencyKey,
        });
      }
    } catch {
      // Explicit exit still clears local identity below.
    } finally {
      this.cancelIdempotencyKey = null;
      this.clearStaleAttempt();
      this.form.controls.code.reset('');
      this.store.clear();
      this.cancelling.set(false);
      await this.router.navigateByUrl('/auth/sign-in');
    }
  }

  /** Maps a failed challenge attempt; the boundary owns the counter. */
  private async handleVerifyFailure(error: MfaFailure): Promise<void> {
    if (SESSION_ENDED_CODES.has(error.code)) {
      await this.returnToSignIn();
      return;
    }
    if (error.code === 'RATE_LIMITED') {
      // Fifth failure (or cooldown): the boundary revoked the challenge.
      this.failure.set(error);
      await this.returnToSignIn();
      return;
    }
    if (error.code === 'INVALID_OR_EXPIRED_PROOF') {
      // The boundary uses this code both for a wrong code and for a
      // session that is no longer MFA_PENDING: re-read the session to
      // disambiguate before counting another attempt.
      if ((await this.resolveProofFailure()) === 'handled') return;
      this.failure.set(error);
      this.failureCount.update((count) => count + 1);
      this.form.controls.code.reset('');
      this.markStaleAttempt();
      if (this.failureCount() >= MAX_CHALLENGE_FAILURES) {
        await this.returnToSignIn();
      }
      return;
    }
    // SERVICE_UNAVAILABLE (offline) is not a wrong code: no counting.
    this.failure.set(error);
    this.form.controls.code.reset('');
    this.markStaleAttempt();
  }

  private async handleEnrollFailure(error: MfaFailure): Promise<void> {
    if (SESSION_ENDED_CODES.has(error.code)) {
      await this.returnToSignIn();
      return;
    }
    if (
      error.code === 'INVALID_OR_EXPIRED_PROOF' &&
      (await this.resolveProofFailure()) === 'handled'
    ) {
      return;
    }
    if (error.code === 'RATE_LIMITED') {
      this.startCooldown(
        error.retryAfterSeconds ?? RATE_LIMITED_FALLBACK_SECONDS,
      );
    }
    this.failure.set(error);
    this.form.controls.code.reset('');
    this.markStaleAttempt();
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

  /**
   * `INVALID_OR_EXPIRED_PROOF` is enumeration-safe and overloaded: the
   * same code means a wrong TOTP code (session still `MFA_PENDING`) or a
   * session that expired/revoked or moved on while the screen was open.
   * Re-reads the trusted session state to decide.
   *
   * Returns `'wrong-code'` when the attempt should be counted, or
   * `'handled'` when the screen already transitioned.
   */
  private async resolveProofFailure(): Promise<'wrong-code' | 'handled'> {
    const session = this.session();
    if (!session) return 'handled';

    let result: AuthOperationResult<AuthSessionState> | null;
    try {
      result = await this.auth.readSession({ sessionId: session.id });
    } catch {
      // Cannot disambiguate: keep the challenge and count the attempt
      // rather than falsely terminating a valid session.
      return 'wrong-code';
    }
    if (!result) return 'wrong-code';
    if (result.outcome === 'FAILED') {
      if (SESSION_ENDED_CODES.has(result.error.code)) {
        await this.returnToSignIn();
        return 'handled';
      }
      return 'wrong-code';
    }

    const state = result.value;
    switch (state.status) {
      case 'MFA_PENDING':
        return 'wrong-code';
      case 'ACTIVE':
        this.store.set(state);
        await this.router.navigateByUrl('/console');
        return 'handled';
      case 'LOCKED':
        this.store.set(state);
        await this.router.navigateByUrl('/signin:lock');
        return 'handled';
      default:
        await this.returnToSignIn();
        return 'handled';
    }
  }

  private async returnToSignIn(): Promise<void> {
    this.clearStaleAttempt();
    this.form.controls.code.reset('');
    this.store.clear();
    await this.router.navigateByUrl('/auth/sign-in');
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
