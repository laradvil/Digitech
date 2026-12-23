import { A11yModule } from '@angular/cdk/a11y';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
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
import {
  AuthSessionStore,
  Phase00AuthRepo,
  RepoError,
} from '@console/data-access';
import {
  AuthEmailAddressSchema,
  type AuthFailure,
  type AuthOperationError,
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

type ActivationFailure = AuthFailure | AuthOperationError;

/**
 * Account activation (`FRONTEND-SCREENS.md` §3.3,
 * `FRONTEND-STATE-MACHINE.md` §5.3).
 *
 * The invitation link carries the one-time token and the bound email
 * (`/auth/activation?token=…&email=…`); the boundary verifies that binding.
 * The invitee sets the first password via `Phase00AuthRepo.consumeInvitation`.
 * Reused/expired/revoked/mismatched links are a terminal, generic outcome -
 * never a retryable error and never a partial activation.
 */
@Component({
  selector: 'pos-console-feature-auth-activation-page',
  templateUrl: './activation.page.html',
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
export class ActivationPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** Bound from the invitation link query parameters. */
  readonly token = input<string>('');
  readonly email = input<string>('');

  private controller: AbortController | null = null;
  private idempotencyKey: string | null = null;
  private attemptSignature: string | null = null;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  private readonly passwordInput =
    viewChild<ElementRef<HTMLInputElement>>('passwordInput');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected readonly submitting = signal(false);
  protected readonly invalidInvitation = signal(false);
  protected readonly failure = signal<ActivationFailure | null>(null);
  protected readonly mismatch = signal(false);
  protected readonly timedOut = signal(false);
  protected readonly staleForm = signal(false);
  protected readonly cooldownSeconds = signal(0);
  protected readonly showPassword = signal(false);
  protected readonly showConfirm = signal(false);

  protected readonly hasInvitation = computed(
    () =>
      this.token().length > 0 &&
      this.email().length > 0 &&
      // A malformed bound email (e.g. a whole URL pasted into the param)
      // can never be a valid invitation: render the terminal generic
      // invalid state instead of submitting into a boundary validation
      // throw. The format check mirrors the boundary schema only.
      AuthEmailAddressSchema.safeParse(this.email()).success,
  );
  protected readonly busy = computed(
    () => this.submitting() || this.cooldownSeconds() > 0,
  );

  constructor() {
    // Deterministic initial focus alongside the CDK trap.
    effect(() => {
      if (this.hasInvitation() && !this.invalidInvitation()) {
        this.passwordInput()?.nativeElement.focus();
      }
    });

    // A different invitation link is a new attempt: clear any stale
    // password entry and terminal/in-flight state from the previous one.
    effect(() => {
      const signature = `${this.token()}::${this.email()}`;
      if (
        this.attemptSignature !== null &&
        this.attemptSignature !== signature
      ) {
        this.attemptSignature = signature;
        this.idempotencyKey = null;
        this.invalidInvitation.set(false);
        this.failure.set(null);
        this.timedOut.set(false);
        this.mismatch.set(false);
        this.form.reset({ password: '', confirmPassword: '' });
        this.staleForm.set(true);
      } else {
        this.attemptSignature = signature;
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

  protected async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    if (!this.hasInvitation()) {
      this.invalidInvitation.set(true);
      return;
    }
    this.mismatch.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { password, confirmPassword } = this.form.getRawValue();
    if (password !== confirmPassword) {
      this.mismatch.set(true);
      return;
    }

    this.failure.set(null);
    this.timedOut.set(false);
    this.submitting.set(true);
    this.idempotencyKey ??= crypto.randomUUID();

    const controller = new AbortController();
    this.controller = controller;
    const timeout = setTimeout(
      () => controller.abort(),
      OPERATION_TIMEOUT_MS,
    );
    try {
      const result = await this.auth.consumeInvitation(
        {
          invitationToken: this.token(),
          email: this.email(),
          password,
          idempotencyKey: this.idempotencyKey,
        },
        { signal: controller.signal },
      );
      // Password values are transient: never retained after an attempt.
      this.form.reset({ password: '', confirmPassword: '' });
      this.showPassword.set(false);
      this.showConfirm.set(false);

      if (result.outcome === 'SUCCEEDED') {
        this.idempotencyKey = null;
        this.store.set(result.value);
        await this.router.navigateByUrl('/console');
        return;
      }

      switch (result.error.code) {
        case 'SERVICE_UNAVAILABLE':
          this.failure.set(result.error);
          return;
        case 'RATE_LIMITED':
          this.failure.set(result.error);
          this.startCooldown(result.error.retryAfterSeconds ?? 60);
          return;
        case 'INVALID_OR_EXPIRED_PROOF':
        case 'FORBIDDEN':
        case 'CONFLICT':
          // Expired (>7 days), reused, revoked, reissued, email mismatch
          // or concurrent consumption: terminal and generic, with no
          // partial activation.
          this.invalidInvitation.set(true);
          return;
        default:
          this.failure.set(result.error);
      }
    } catch (error) {
      this.form.reset({ password: '', confirmPassword: '' });
      if (controller.signal.aborted) {
        this.timedOut.set(true);
      } else if (
        error instanceof RepoError &&
        error.code === 'VALIDATION'
      ) {
        // Malformed token/email input rejected by boundary validation:
        // same terminal generic invalid state as a failed proof - never
        // the unavailable outcome, and no retry.
        this.invalidInvitation.set(true);
      } else {
        this.failure.set({ code: 'SERVICE_UNAVAILABLE' });
      }
    } finally {
      clearTimeout(timeout);
      if (this.controller === controller) {
        this.controller = null;
      }
      this.submitting.set(false);
    }
  }

  protected goToSignIn(): void {
    void this.router.navigateByUrl('/auth/sign-in');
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
}
