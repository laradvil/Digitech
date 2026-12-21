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
import { A11yModule } from '@angular/cdk/a11y';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import {
  evaluateAuthSessionAge,
  type AuthFailure,
  type AuthOperationError,
  type AuthOperationResult,
  type AuthSessionState,
  type ExpiredSessionState,
  type RevokedSessionState,
} from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { PosCyberSurfaceDirective, StatusBadge } from '@shared/ui-common';

import { toRevokedSessionState } from '../denied/denied-outcome.panel';
import {
  RateLimitedOutcome,
  RATE_LIMITED_FALLBACK_SECONDS,
} from '../rate-limited/rate-limited-outcome';
import { UnavailableOutcome } from '../unavailable/unavailable-outcome';

const OPERATION_TIMEOUT_MS = 15_000;
const SESSION_CHECK_INTERVAL_MS = 15_000;
const MAX_UNLOCK_FAILURES = 5;

type LockFailure = AuthFailure | AuthOperationError;

const SESSION_ENDED_CODES: ReadonlySet<string> = new Set([
  'SESSION_EXPIRED',
  'SESSION_REVOKED',
  'UNAUTHENTICATED',
]);

/**
 * Lock/unlock overlay (`FRONTEND-SCREENS.md` §3.6). Renders over the
 * current protected route while the trusted boundary reports the
 * session as `LOCKED`; the overlay is never a route and cannot be
 * dismissed - the user must unlock or sign out.
 *
 * Unlocking is password-only and always online: the locked session is
 * revalidated at the boundary before the attempt, and the unlocked session
 * is revalidated (`refreshSession`) before protected content is restored.
 * The password is transient and never persisted.
 *
 * Absolute expiry while locked is not unlockable (§3.7): the store
 * transitions to `EXPIRED` and the shell-hosted session-expired panel
 * replaces this overlay with sign-in as the only action. Identity
 * revocation while locked (§3.8) transitions the store to `REVOKED` so
 * the denied-outcome host clears and signs in; unauthenticated
 * sessions keep the direct sign-in redirect.
 */
@Component({
  selector: 'pos-console-feature-auth-lock-overlay',
  templateUrl: './lock-overlay.page.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    A11yModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    PosCyberSurfaceDirective,
    ReactiveFormsModule,
    RateLimitedOutcome,
    StatusBadge,
    UnavailableOutcome,
    TranslocoDirective,
  ],
})
export class LockOverlayPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private controller: AbortController | null = null;
  private checkInterval: ReturnType<typeof setInterval> | null = null;
  private checking = false;
  private wasLocked = false;

  /**
   * Idempotency keys are stable per logical operation: a retry after a
   * timeout reuses the key so the boundary replays its stored result
   * instead of applying the operation twice.
   */
  private signOutIdempotencyKey: string | null = null;
  private refreshIdempotencyKey: string | null = null;
  /** Incremented on sign-out: in-flight attempts must not apply results. */
  private attemptGeneration = 0;
  private signingOut = false;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected readonly submitting = signal(false);
  protected readonly revalidating = signal(false);
  protected readonly failure = signal<LockFailure | null>(null);
  protected readonly failureCount = signal(0);
  protected readonly showPassword = signal(false);
  protected readonly timedOut = signal(false);
  protected readonly staleForm = signal(false);
  protected readonly cooldownSeconds = signal(0);

  /** Session id of a successfully unlocked session awaiting revalidation. */
  private readonly pendingUnlockedSessionId = signal<string | null>(null);

  private readonly passwordInput =
    viewChild<ElementRef<HTMLInputElement>>('passwordInput');

  protected readonly isLocked = computed(() => this.store.isLocked());

  protected readonly lockedEmail = computed(() => {
    const session = this.store.session();
    return session?.status === 'LOCKED' ? session.actor.email : null;
  });

  protected readonly submitDisabled = computed(
    () =>
      this.submitting() || this.revalidating() || this.cooldownSeconds() > 0,
  );

  protected readonly submitLabelKey = computed(() => {
    if (this.revalidating()) return 'shell.auth.phase00Lock.revalidating';
    if (this.pendingUnlockedSessionId()) {
      return 'shell.auth.phase00Lock.retry';
    }
    if (this.submitting()) return 'shell.auth.phase00Lock.unlocking';
    return 'shell.auth.phase00Lock.unlock';
  });

  /** Announcement text for the lock event (reason when known). */
  protected readonly announcementKey = computed(() =>
    this.store.lockReason() === 'idle'
      ? 'shell.auth.phase00Lock.lockAnnouncementIdle'
      : 'shell.auth.phase00Lock.lockAnnouncement',
  );

  constructor() {
    // Deterministic initial focus alongside the CDK trap (the trap also
    // keeps Tab inside the modal, but its focus is deferred).
    effect(() => {
      if (this.isLocked()) {
        this.passwordInput()?.nativeElement.focus();
      }
    });

    // Stale-form detection: the overlay component survives lock cycles,
    // so a leftover password from an abandoned attempt must be cleared
    // (and reported) whenever the overlay re-opens.
    effect(() => {
      const locked = this.isLocked();
      if (locked && !this.wasLocked) {
        const hadValue = this.form.controls.password.value.length > 0;
        this.form.reset({ password: '' });
        this.failure.set(null);
        this.timedOut.set(false);
        this.failureCount.set(0);
        this.staleForm.set(hadValue);
        this.signOutIdempotencyKey = null;
        this.refreshIdempotencyKey = null;
        this.stopCooldown();
        this.cooldownSeconds.set(0);
        this.pendingUnlockedSessionId.set(null);
      }
      this.wasLocked = locked;
    });

    this.destroyRef.onDestroy(() => {
      this.controller?.abort();
      this.stopCooldown();
      if (this.checkInterval !== null) {
        clearInterval(this.checkInterval);
      }
    });
    this.checkInterval = setInterval(
      () => this.checkSessionExpiry(),
      SESSION_CHECK_INTERVAL_MS,
    );
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.submitDisabled()) return;

    // A previous unlock succeeded but revalidation did not: retry the
    // revalidation (same idempotency key), not the password attempt.
    if (this.pendingUnlockedSessionId()) {
      await this.revalidateAfterUnlock();
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const password = this.form.controls.password.value;
    if (typeof password !== 'string') return;

    const locked = this.store.session();
    if (locked?.status !== 'LOCKED') return;

    this.failure.set(null);
    this.timedOut.set(false);
    // Set synchronously: a second submit while the attempt is awaiting
    // must not start another attempt.
    this.submitting.set(true);
    const controller = new AbortController();
    this.controller = controller;
    const generation = this.attemptGeneration;
    const timeout = setTimeout(
      () => controller.abort(),
      OPERATION_TIMEOUT_MS,
    );
    try {
      // Invoke the trusted revalidation first (advisory: it may navigate
      // away for a terminal session), then the credential attempt. Both
      // are dispatched synchronously so the duplicate-submit window is
      // closed; the post-unlock revalidation below is the gate before
      // content is restored.
      const preCheck = this.revalidateBeforeUnlock(locked.id);
      const unlockPromise = this.auth.unlockPassword(
        { sessionId: locked.id, password },
        { signal: controller.signal },
      );
      await preCheck;
      const result = await unlockPromise;
      // Signed out while in flight: never apply the late result (no
      // pending unlock, no revalidation, no restored content).
      if (generation !== this.attemptGeneration) return;
      if (result.outcome === 'UNLOCKED') {
        // Password consumed; content is restored only after the
        // post-unlock revalidation below.
        this.form.controls.password.reset('');
        this.pendingUnlockedSessionId.set(result.session.id);
        await this.revalidateAfterUnlock();
        return;
      }
      await this.handleUnlockFailure(result.error);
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

  protected async signOut(): Promise<void> {
    if (this.signingOut) return;
    const session = this.store.session();
    if (
      !session ||
      (session.status !== 'LOCKED' && session.status !== 'ACTIVE')
    ) {
      return;
    }
    this.signingOut = true;
    // Navigation interruption (§6.6): abort/invalidate any in-flight
    // unlock or revalidation so a late result cannot restore content
    // after this explicit exit.
    this.attemptGeneration += 1;
    this.controller?.abort();
    this.signOutIdempotencyKey ??= crypto.randomUUID();
    try {
      await this.auth.signOut({
        sessionId: session.id,
        idempotencyKey: this.signOutIdempotencyKey,
      });
    } catch {
      // Explicit exit still clears local identity below.
    } finally {
      this.signingOut = false;
    }
    this.signOutIdempotencyKey = null;
    this.store.clear();
    await this.router.navigateByUrl('/auth/sign-in');
  }

  /**
   * Advisory trusted-boundary revalidation before an unlock attempt:
   * a terminal session navigates to sign-in and an unavailable boundary
   * surfaces the unavailable outcome. The unlock operation itself stays
   * authoritative, so a transport error here does not block it.
   */
  private async revalidateBeforeUnlock(sessionId: string): Promise<void> {
    const generation = this.attemptGeneration;
    let pre: AuthOperationResult<AuthSessionState>;
    try {
      pre = await this.auth.refreshSession({
        sessionId,
        idempotencyKey: crypto.randomUUID(),
      });
    } catch {
      return;
    }
    if (generation !== this.attemptGeneration) return;
    if (pre.outcome === 'FAILED') {
      if (pre.error.code === 'SESSION_EXPIRED') {
        this.expireSession();
        return;
      }
      if (pre.error.code === 'SESSION_REVOKED') {
        this.revokeSession();
        return;
      }
      if (SESSION_ENDED_CODES.has(pre.error.code)) {
        await this.returnToSignIn();
        return;
      }
      if (pre.error.code === 'RATE_LIMITED') {
        this.startCooldown(
          pre.error.retryAfterSeconds ?? RATE_LIMITED_FALLBACK_SECONDS,
        );
      }
      this.failure.set(pre.error);
      return;
    }
    if (pre.value.status === 'EXPIRED') {
      this.expireSession(pre.value);
    } else if (pre.value.status === 'REVOKED') {
      this.revokeSession(pre.value);
    } else if (pre.value.status === 'UNAUTHENTICATED') {
      await this.returnToSignIn();
    }
  }

  /**
   * Post-unlock revalidation (`refreshSession`): restores protected
   * content only after the trusted boundary re-confirms session age,
   * account status, membership and grants.
   */
  private async revalidateAfterUnlock(): Promise<void> {
    const sessionId = this.pendingUnlockedSessionId();
    if (!sessionId) return;

    this.refreshIdempotencyKey ??= crypto.randomUUID();
    this.revalidating.set(true);
    this.failure.set(null);
    this.timedOut.set(false);

    const controller = new AbortController();
    this.controller = controller;
    const generation = this.attemptGeneration;
    const timeout = setTimeout(
      () => controller.abort(),
      OPERATION_TIMEOUT_MS,
    );
    try {
      const result = await this.auth.refreshSession(
        {
          sessionId,
          idempotencyKey: this.refreshIdempotencyKey,
        },
        { signal: controller.signal },
      );
      if (generation !== this.attemptGeneration) return;
      if (result.outcome === 'SUCCEEDED') {
        this.pendingUnlockedSessionId.set(null);
        this.refreshIdempotencyKey = null;
        this.failureCount.set(0);
        this.failure.set(null);
        this.staleForm.set(false);
        this.store.set(result.value);
        return;
      }
      if (result.error.code === 'SESSION_EXPIRED') {
        this.expireSession();
        return;
      }
      if (result.error.code === 'SESSION_REVOKED') {
        this.revokeSession();
        return;
      }
      if (SESSION_ENDED_CODES.has(result.error.code)) {
        await this.returnToSignIn();
        return;
      }
      // Includes offline: stay locked and offer a retry (the key is
      // retained so the retry stays idempotent).
      if (result.error.code === 'RATE_LIMITED') {
        this.startCooldown(
          result.error.retryAfterSeconds ?? RATE_LIMITED_FALLBACK_SECONDS,
        );
      }
      this.failure.set(result.error);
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
      this.revalidating.set(false);
    }
  }

  /** Maps a failed unlock attempt without ever hinting at account state. */
  private async handleUnlockFailure(error: LockFailure): Promise<void> {
    if (error.code === 'SESSION_EXPIRED') {
      this.expireSession();
      return;
    }
    if (error.code === 'SESSION_REVOKED') {
      this.revokeSession();
      return;
    }
    if (SESSION_ENDED_CODES.has(error.code)) {
      await this.returnToSignIn();
      return;
    }
    if (error.code === 'INVALID_CREDENTIALS') {
      this.failure.set(error);
      this.failureCount.update((count) => count + 1);
      // The password is transient; a failed attempt leaves no value.
      this.form.controls.password.reset('');
      if (this.failureCount() >= MAX_UNLOCK_FAILURES) {
        // Escalation (POLICY.md §6): the boundary revoked the session.
        await this.returnToSignIn();
      }
      return;
    }
    if (error.code === 'RATE_LIMITED') {
      // Escalated unlock lockout (§3.10): the boundary has already
      // decided the cooldown/account state, so land on sign-in like
      // the fifth-failure escalation above (never unlock from here).
      this.form.controls.password.reset('');
      await this.returnToSignIn();
      return;
    }
    // SERVICE_UNAVAILABLE (offline), ... are not password failures:
    // never increment the counter (no local verification).
    this.failure.set(error);
  }

  private async handleSessionFailure(error: LockFailure): Promise<void> {
    if (error.code === 'SESSION_EXPIRED') {
      this.expireSession();
      return;
    }
    if (error.code === 'SESSION_REVOKED') {
      this.revokeSession();
      return;
    }
    if (SESSION_ENDED_CODES.has(error.code)) {
      await this.returnToSignIn();
      return;
    }
    if (error.code === 'RATE_LIMITED') {
      this.startCooldown(
        error.retryAfterSeconds ?? RATE_LIMITED_FALLBACK_SECONDS,
      );
    }
    this.failure.set(error);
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
   * Transitions the store to `EXPIRED` (§3.7) instead of clearing and
   * navigating: the shell-hosted session-expired panel latches from the
   * store state, clears it, and replaces this overlay. Idempotent - a
   * second expiry outcome (e.g. the unlock attempt dispatched alongside
   * the pre-check) must not clear the state before the panel latches.
   */
  private expireSession(expired?: ExpiredSessionState): void {
    this.pendingUnlockedSessionId.set(null);
    this.refreshIdempotencyKey = null;
    this.form.controls.password.reset('');
    if (expired) {
      this.store.set(expired);
      return;
    }
    const session = this.store.session();
    if (session?.status === 'EXPIRED') return;
    if (session?.status === 'LOCKED' || session?.status === 'ACTIVE') {
      this.store.set({
        status: 'EXPIRED',
        id: session.id,
        userId: session.actor.userId,
        email: session.actor.email,
        authenticatedAt: session.authenticatedAt,
        expiresAt: session.expiresAt,
      });
      return;
    }
    this.store.clear();
  }

  /**
   * Transitions the store to `REVOKED` (§3.8) instead of clearing and
   * navigating: the shell-hosted denied-outcome panel clears protected
   * state and lands on sign-in. Idempotent - deriving from an already
   * `REVOKED` store state returns it unchanged, so a second revocation
   * outcome must not clear the state before the panel handles it.
   */
  private revokeSession(revoked?: RevokedSessionState): void {
    this.pendingUnlockedSessionId.set(null);
    this.refreshIdempotencyKey = null;
    this.form.controls.password.reset('');
    const next = revoked ?? toRevokedSessionState(this.store.session());
    if (next) {
      this.store.set(next);
    } else {
      this.store.clear();
    }
  }

  private async returnToSignIn(): Promise<void> {
    this.stopCooldown();
    this.cooldownSeconds.set(0);
    this.pendingUnlockedSessionId.set(null);
    this.refreshIdempotencyKey = null;
    this.store.clear();
    await this.router.navigateByUrl('/auth/sign-in');
  }

  /**
   * Local 12-hour absolute-age check plus a trusted re-check while
   * locked: expiry transitions the store to `EXPIRED` for the
   * session-expired panel, revocation returns the terminal to sign-in;
   * an `ACTIVE` session (unlocked elsewhere) is revalidated first.
   */
  protected checkSessionExpiry(): void {
    const session = this.store.session();
    if (session?.status !== 'LOCKED') return;

    const age = evaluateAuthSessionAge({
      authenticatedAt: session.authenticatedAt,
      now: new Date().toISOString(),
    });
    if (age.expired) {
      // Absolute expiry while locked: no unlock is offered; the
      // session-expired panel replaces this overlay (§3.7).
      this.expireSession();
      return;
    }
    void this.checkRemoteSession(session.id);
  }

  private async checkRemoteSession(sessionId: string): Promise<void> {
    if (this.checking || this.submitting() || this.revalidating()) return;
    this.checking = true;
    const generation = this.attemptGeneration;
    try {
      const result = await this.auth.readSession({ sessionId });
      if (generation !== this.attemptGeneration) return;
      if (result.outcome === 'FAILED') {
        await this.handleSessionFailure(result.error);
        return;
      }
      const state: AuthSessionState = result.value;
      if (state.status === 'ACTIVE') {
        this.pendingUnlockedSessionId.set(state.id);
        await this.revalidateAfterUnlock();
      } else if (state.status === 'EXPIRED') {
        this.expireSession(state);
      } else if (state.status === 'REVOKED') {
        this.revokeSession(state);
      } else if (state.status !== 'LOCKED') {
        await this.returnToSignIn();
      }
    } catch {
      // Offline/transport error: the retained session stays locked and
      // hidden; revocation is enforced on the next trusted check.
    } finally {
      this.checking = false;
    }
  }
}
