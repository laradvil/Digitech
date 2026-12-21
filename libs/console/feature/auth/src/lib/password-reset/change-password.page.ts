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
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router } from '@angular/router';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type { AuthFailure, AuthOperationError } from '@console/domain';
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
const STALE_ATTEMPT_KEY = 'pos.auth.changepassword.attempt';

type ChangeFailure = AuthFailure | AuthOperationError;
type PasswordField = 'current' | 'new' | 'confirm';

const SESSION_ENDED_CODES: ReadonlySet<string> = new Set([
  'SESSION_EXPIRED',
  'SESSION_REVOKED',
  'UNAUTHENTICATED',
]);

/**
 * Authenticated credential change (`FRONTEND-SCREENS.md` §3.5,
 * `FRONTEND-STATE-MACHINE.md` §5.5): current-password reauthentication plus
 * the new password, through `Phase00AuthRepo.changePassword`. The trusted
 * boundary revokes the other sessions on success (`SESS-05`). All password
 * values are transient and cleared after every attempt.
 */
@Component({
  selector: 'pos-console-feature-auth-change-password-page',
  templateUrl: './change-password.page.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    A11yModule,
    DeniedOutcomePanel,
    EmptyState,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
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
export class ChangePasswordPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private controller: AbortController | null = null;

  private readonly currentPasswordInput =
    viewChild<ElementRef<HTMLInputElement>>('currentPasswordInput');
  private idempotencyKey: string | null = null;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    currentPassword: ['', [Validators.required, Validators.minLength(6)]],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected readonly submitting = signal(false);
  /** Terminal workspace denial (§3.8): renders the denied panel, no retry. */
  protected readonly deniedCode = signal<WorkspaceDenialCode | null>(null);
  protected readonly acknowledged = signal(false);
  protected readonly failure = signal<ChangeFailure | null>(null);
  protected readonly mismatch = signal(false);
  protected readonly timedOut = signal(false);
  protected readonly staleForm = signal(false);
  protected readonly cooldownSeconds = signal(0);
  protected readonly visible = signal<Record<PasswordField, boolean>>({
    current: false,
    new: false,
    confirm: false,
  });

  constructor() {
    this.restoreStaleAttempt();

    // Deterministic initial focus alongside the CDK focus marker.
    effect(() => {
      this.currentPasswordInput()?.nativeElement.focus();
    });
    this.destroyRef.onDestroy(() => {
      this.controller?.abort();
      this.stopCooldown();
    });
  }

  protected toggle(field: PasswordField): void {
    this.visible.update((visible) => ({
      ...visible,
      [field]: !visible[field],
    }));
  }

  protected async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.submitting() || this.cooldownSeconds() > 0) return;
    if (this.deniedCode()) return;
    this.mismatch.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword, confirmPassword } =
      this.form.getRawValue();
    if (newPassword !== confirmPassword) {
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
      const result = await this.auth.changePassword(
        {
          currentPassword,
          newPassword,
          idempotencyKey: this.idempotencyKey,
        },
        { signal: controller.signal },
      );
      // Passwords are transient: never retained after an attempt.
      this.form.reset({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      if (result.outcome === 'SUCCEEDED') {
        this.idempotencyKey = null;
        this.clearStaleAttempt();
        this.acknowledged.set(true);
        return;
      }
      this.markStaleAttempt();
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
      this.form.reset({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      this.markStaleAttempt();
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
