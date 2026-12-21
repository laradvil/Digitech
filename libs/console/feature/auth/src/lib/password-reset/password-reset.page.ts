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
import {
  AuthSessionStore,
  Phase00AuthRepo,
  RoleAccessService,
} from '@console/data-access';
import type { AuthFailure, AuthOperationError } from '@console/domain';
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
const STALE_EMAIL_KEY = 'pos.auth.passwordreset.email';

type ResetFailure = AuthFailure | AuthOperationError;

/**
 * Self-service password reset request (`FRONTEND-SCREENS.md` §3.5).
 *
 * Calls `Phase00AuthRepo.requestPasswordReset` and always shows the same
 * acknowledgment, whether or not the account exists (anti-enumeration).
 * Never retains the entered email after a successful request.
 */
@Component({
  selector: 'pos-console-feature-auth-password-reset-page',
  templateUrl: './password-reset.page.html',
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
export class PasswordResetPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly access = inject(RoleAccessService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private controller: AbortController | null = null;

  private readonly emailInput =
    viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly submitting = signal(false);
  protected readonly acknowledged = signal(false);
  protected readonly failure = signal<ResetFailure | null>(null);
  protected readonly timedOut = signal(false);
  protected readonly staleForm = signal(false);
  protected readonly cooldownSeconds = signal(0);

  protected readonly submitDisabled = computed(
    () => this.submitting() || this.cooldownSeconds() > 0,
  );
  protected readonly canChangePassword = computed(
    () => this.store.session()?.status === 'ACTIVE',
  );
  protected readonly canAdminReset = computed(() =>
    this.access.can('users:manage'),
  );

  constructor() {
    this.restoreStaleEmail();

    // Deterministic initial focus alongside the CDK focus marker.
    effect(() => {
      this.emailInput()?.nativeElement.focus();
    });
    this.destroyRef.onDestroy(() => {
      this.controller?.abort();
      this.stopCooldown();
    });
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

    const email = this.form.controls.email.value.trim();
    this.failure.set(null);
    this.timedOut.set(false);
    this.submitting.set(true);

    const controller = new AbortController();
    this.controller = controller;
    const timeout = setTimeout(
      () => controller.abort(),
      OPERATION_TIMEOUT_MS,
    );
    try {
      const result = await this.auth.requestPasswordReset(
        { email },
        { signal: controller.signal },
      );
      if (result.outcome === 'SUCCEEDED') {
        // Generic acknowledgment: identical for existing and
        // non-existing accounts, derived only from the operation result.
        this.acknowledged.set(true);
        this.persistEmail(null);
        this.form.controls.email.reset('');
        return;
      }
      this.failure.set(result.error);
      this.persistEmail(email);
      if (result.error.code === 'RATE_LIMITED') {
        this.startCooldown(result.error.retryAfterSeconds ?? 60);
      }
    } catch {
      if (controller.signal.aborted) {
        this.timedOut.set(true);
      } else {
        this.failure.set({ code: 'SERVICE_UNAVAILABLE' });
      }
      this.persistEmail(email);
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

  protected goToChangePassword(): void {
    void this.router.navigateByUrl('/auth/change-password');
  }

  protected goToAdminReset(): void {
    void this.router.navigateByUrl('/auth/admin-password-reset');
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

  private restoreStaleEmail(): void {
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
      // Storage unavailable: stale-form support degrades, reset does not.
    }
  }
}
