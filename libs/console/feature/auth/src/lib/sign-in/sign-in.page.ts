import { A11yModule } from '@angular/cdk/a11y';
import {
  Component,
  ElementRef,
  computed,
  DestroyRef,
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
import type { AuthFailure } from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  PageHeader,
  PosCyberSurfaceDirective,
  PosInteractiveCardDirective,
  StatusBadge,
} from '@shared/ui-common';

import {
  RateLimitedOutcome,
  RATE_LIMITED_FALLBACK_SECONDS,
} from '../rate-limited/rate-limited-outcome';
import { UnavailableOutcome } from '../unavailable/unavailable-outcome';

const STALE_EMAIL_KEY = 'pos.auth.signin.email';
const SIGN_IN_TIMEOUT_MS = 15_000;

/**
 * Sign-in screen (`FRONTEND-SCREENS.md` §3.1): email + password through
 * `Phase00AuthRepo.signIn`, outcome-driven transitions, and the explicit
 * transient states. Never infers success locally and never retains the
 * password.
 */
@Component({
  selector: 'pos-console-feature-auth-sign-in-page',
  templateUrl: './sign-in.page.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    A11yModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    PageHeader,
    PosCyberSurfaceDirective,
    PosInteractiveCardDirective,
    ReactiveFormsModule,
    RateLimitedOutcome,
    StatusBadge,
    TranslocoDirective,
    UnavailableOutcome,
  ],
})
export class SignInPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly router = inject(Router);
  private readonly store = inject(AuthSessionStore);
  private readonly destroyRef = inject(DestroyRef);

  private controller: AbortController | null = null;

  private readonly emailInput =
    viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected readonly submitting = signal(false);
  protected readonly failure = signal<AuthFailure | null>(null);
  protected readonly showPassword = signal(false);
  protected readonly retryBlocked = signal(false);
  protected readonly timedOut = signal(false);
  protected readonly staleForm = signal(false);

  protected readonly cooldownSeconds = signal(0);
  protected readonly submitDisabled = computed(
    () =>
      this.submitting() || this.retryBlocked() || this.cooldownSeconds() > 0,
  );

  constructor() {
    this.restoreStaleDraft();

    // Deterministic initial focus alongside the CDK focus marker.
    effect(() => {
      this.emailInput()?.nativeElement.focus();
    });
    this.destroyRef.onDestroy(() => {
      this.controller?.abort();
      this.stopCooldown();
    });
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected clearStaleForm(): void {
    this.persistEmail(null);
    this.form.controls.email.reset('');
    this.staleForm.set(false);
  }

  protected async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.submitDisabled()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.failure.set(null);
    this.timedOut.set(false);
    this.submitting.set(true);

    const controller = new AbortController();
    this.controller = controller;
    const timeout = setTimeout(() => controller.abort(), SIGN_IN_TIMEOUT_MS);
    try {
      const result = await this.auth.signIn(
        { email: email.trim(), password },
        { signal: controller.signal },
      );
      switch (result.outcome) {
        case 'AUTHENTICATED':
          this.store.set(result.session);
          this.persistEmail(null);
          await this.router.navigateByUrl('/console');
          break;
        case 'MFA_PENDING':
          this.store.set(result.session);
          this.persistEmail(null);
          await this.router.navigateByUrl('/auth/admin-mfa');
          break;
        case 'FAILED': {
          this.failure.set(result.error);
          // The password is never retained after an attempt.
          this.form.controls.password.reset('');
          // An abandoned attempt leaves only the non-sensitive email.
          this.persistEmail(email.trim());
          if (result.error.code === 'SERVICE_UNAVAILABLE') {
            this.retryBlocked.set(true);
          }
          if (result.error.code === 'RATE_LIMITED') {
            this.startCooldown(
              result.error.retryAfterSeconds ??
                RATE_LIMITED_FALLBACK_SECONDS,
            );
          }
          break;
        }
      }
    } catch {
      if (controller.signal.aborted) {
        this.timedOut.set(true);
      } else {
        this.failure.set({ code: 'SERVICE_UNAVAILABLE' });
        this.retryBlocked.set(true);
      }
    } finally {
      clearTimeout(timeout);
      this.controller = null;
      this.submitting.set(false);
    }
  }

  protected goToPasswordReset(): void {
    // The password-reset route (FRONTEND-SCREENS.md §3.5) owns the
    // reset request/landing flow.
    void this.router.navigateByUrl('/auth/password-reset');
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

  private restoreStaleDraft(): void {
    const saved = this.readStoredEmail();
    if (saved) {
      this.form.controls.email.setValue(saved);
      this.staleForm.set(true);
    }
  }

  private readStoredEmail(): string | null {
    try {
      return globalThis.sessionStorage?.getItem(STALE_EMAIL_KEY) ?? null;
    } catch {
      return null;
    }
  }

  private persistEmail(email: string | null): void {
    try {
      if (email) {
        globalThis.sessionStorage?.setItem(STALE_EMAIL_KEY, email);
      } else {
        globalThis.sessionStorage?.removeItem(STALE_EMAIL_KEY);
      }
    } catch {
      // Storage unavailable: stale-form support degrades, sign-in does not.
    }
  }
}
