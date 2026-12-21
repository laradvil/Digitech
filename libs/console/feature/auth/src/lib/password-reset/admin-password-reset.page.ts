import { A11yModule } from '@angular/cdk/a11y';
import {
  Component,
  DestroyRef,
  ElementRef,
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
  UserManagementRepo,
} from '@console/data-access';
import type {
  AuthFailure,
  AuthOperationError,
  User,
} from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  EmptyState,
  PageHeader,
  PosCyberSurfaceDirective,
  StatusBadge,
} from '@shared/ui-common';

import {
  DeniedOutcomePanel,
  toRevokedSessionState,
  type WorkspaceDenialCode,
} from '../denied/denied-outcome.panel';
import {
  SessionExpiredPanel,
  toExpiredSessionState,
} from '../session-expired/session-expired.panel';
import { RateLimitedOutcome } from '../rate-limited/rate-limited-outcome';
import { UnavailableOutcome } from '../unavailable/unavailable-outcome';

const OPERATION_TIMEOUT_MS = 15_000;

type AdminResetFailure = AuthFailure | AuthOperationError;

const SESSION_ENDED_CODES: ReadonlySet<string> = new Set([
  'SESSION_EXPIRED',
  'SESSION_REVOKED',
  'UNAUTHENTICATED',
]);

/**
 * Privileged admin-initiated password reset (`FRONTEND-SCREENS.md` §3.5,
 * `POLICY.md` §7). The operator enters the target account email; the
 * account is resolved through the user directory and
 * `Phase00AuthRepo.initiateAdminPasswordReset` triggers the provider's reset
 * email out of band. The operator never sees or sets the password or link,
 * and the acknowledgment is identical whether or not the account exists.
 */
@Component({
  selector: 'pos-console-feature-auth-admin-password-reset-page',
  templateUrl: './admin-password-reset.page.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    A11yModule,
    DeniedOutcomePanel,
    EmptyState,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    PageHeader,
    PosCyberSurfaceDirective,
    ReactiveFormsModule,
    SessionExpiredPanel,
    RateLimitedOutcome,
    StatusBadge,
    UnavailableOutcome,
    TranslocoDirective,
  ],
})
export class AdminPasswordResetPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly users = inject(UserManagementRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private controller: AbortController | null = null;

  private readonly emailInput =
    viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private idempotencyKey: string | null = null;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly submitting = signal(false);
  /** Terminal workspace denial (§3.8): renders the denied panel, no retry. */
  protected readonly deniedCode = signal<WorkspaceDenialCode | null>(null);
  protected readonly acknowledged = signal(false);
  protected readonly failure = signal<AdminResetFailure | null>(null);
  protected readonly timedOut = signal(false);
  protected readonly cooldownSeconds = signal(0);

  constructor() {
    // Deterministic initial focus alongside the CDK focus marker.
    effect(() => {
      this.emailInput()?.nativeElement.focus();
    });

    this.destroyRef.onDestroy(() => {
      this.controller?.abort();
      this.stopCooldown();
    });
  }

  protected async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.submitting() || this.cooldownSeconds() > 0) return;
    if (this.deniedCode()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const email = this.form.controls.email.value.trim();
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
      const target = await this.resolveTarget(email, controller.signal);
      if (!target) {
        if (this.failure()) return;
        // Anti-enumeration: unknown accounts get the same
        // acknowledgment as existing ones (nothing is sent).
        this.acknowledge();
        return;
      }

      const result = await this.auth.initiateAdminPasswordReset(
        {
          targetUserId: target.id,
          idempotencyKey: this.idempotencyKey,
        },
        { signal: controller.signal },
      );
      if (result.outcome === 'SUCCEEDED') {
        this.idempotencyKey = null;
        this.acknowledge();
        return;
      }
      if (result.error.code === 'SESSION_EXPIRED') {
        // §3.7: transition to `EXPIRED` so the embedded panel renders;
        // the panel latches and clears the store. No silent redirect.
        const expired = toExpiredSessionState(this.store.session());
        if (expired) {
          this.store.set(expired);
          return;
        }
      }
      if (result.error.code === 'SESSION_REVOKED') {
        // §3.8: transition to `REVOKED` so the denied-outcome host
        // clears protected state and lands on sign-in (never unlock).
        const revoked = toRevokedSessionState(this.store.session());
        if (revoked) {
          this.store.set(revoked);
          return;
        }
      }
      if (
        result.error.code === 'FORBIDDEN' ||
        result.error.code === 'CONFLICT'
      ) {
        // §3.8: workspace-scoped denial - terminal generic panel on
        // this surface, session retained, no cause inferred.
        this.deniedCode.set(result.error.code);
        return;
      }
      if (SESSION_ENDED_CODES.has(result.error.code)) {
        this.store.clear();
        await this.router.navigateByUrl('/auth/sign-in');
        return;
      }
      this.failure.set(result.error);
      if (result.error.code === 'RATE_LIMITED') {
        this.startCooldown(result.error.retryAfterSeconds ?? 60);
      }
    } catch {
      if (controller.signal.aborted) {
        this.timedOut.set(true);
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

  protected goToConsole(): void {
    void this.router.navigateByUrl('/console');
  }

  protected goToSignIn(): void {
    void this.router.navigateByUrl('/auth/sign-in');
  }

  private async resolveTarget(
    email: string,
    signal: AbortSignal,
  ): Promise<User | null> {
    try {
      const users = await this.users.list({ search: email }, { signal });
      return (
        users.find(
          (user) => user.email.toLowerCase() === email.toLowerCase(),
        ) ?? null
      );
    } catch {
      // Directory unavailable: a generic outcome, never an existence hint.
      this.failure.set({ code: 'SERVICE_UNAVAILABLE' });
      return null;
    }
  }

  private acknowledge(): void {
    this.form.controls.email.reset('');
    this.acknowledged.set(true);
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
