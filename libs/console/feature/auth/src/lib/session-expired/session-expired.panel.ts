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
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { AuthSessionStore } from '@console/data-access';
import {
  AUTH_SESSION_MAX_AGE_MS,
  evaluateAuthSessionAge,
  type AuthSessionState,
  type ExpiredSessionState,
} from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  EmptyState,
  PageHeader,
  PosCyberSurfaceDirective,
  StatusBadge,
} from '@shared/ui-common';

/**
 * Session-expired outcome panel (`FRONTEND-SCREENS.md` §3.7,
 * `FRONTEND-STATE-MACHINE.md` §5.7).
 *
 * Hosted by the shell over protected surfaces (like the lock overlay) or
 * embedded per-surface on protected routes outside the shell, and
 * shown once when the trusted boundary reports the session `EXPIRED` -
 * via `refreshSession`/`readSession` state landing in
 * `AuthSessionStore`, or via a protected operation failure the host
 * surface translated into that state - or when the presentation-only
 * 12-hour timer (`evaluateAuthSessionAge` over `AUTH_SESSION_MAX_AGE_MS`)
 * reaches absolute expiry for an `ACTIVE`/`LOCKED` session, including
 * while offline. The boundary stays authoritative: the timer only
 * renders the outcome at the same instant the boundary would expire the
 * session, and a retained session is never force-logged-out before it.
 *
 * On expiry the panel latches visible, clears the session store (and
 * with it any retained protected identity), and offers exactly one
 * action - email + password sign-in. Unlock is never offered, including
 * when expiry happens while locked, and back navigation cannot restore
 * protected content because the cleared store fails the route guards.
 * `REVOKED`/`UNAUTHENTICATED` are not handled here (§3.8).
 */
/**
 * Derives the `EXPIRED` store state a host surface transitions to when a
 * protected operation reports `SESSION_EXPIRED` (§3.7), retaining the
 * session identity needed for the panel announcement. Returns `null`
 * for states that carry no expirable session (the host then keeps its
 * previous clear + sign-in behaviour).
 */
export function toExpiredSessionState(
  session: AuthSessionState | null,
): ExpiredSessionState | null {
  if (!session) return null;
  if (session.status === 'EXPIRED') return session;
  if (session.status === 'ACTIVE' || session.status === 'LOCKED') {
    return {
      status: 'EXPIRED',
      id: session.id,
      userId: session.actor.userId,
      email: session.actor.email,
      authenticatedAt: session.authenticatedAt,
      expiresAt: session.expiresAt,
    };
  }
  return null;
}

@Component({
  selector: 'pos-console-feature-auth-session-expired-panel',
  templateUrl: './session-expired.panel.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    A11yModule,
    EmptyState,
    MatButtonModule,
    PageHeader,
    PosCyberSurfaceDirective,
    StatusBadge,
    TranslocoDirective,
  ],
})
export class SessionExpiredPanel {
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly panelHeading =
    viewChild<ElementRef<HTMLElement>>('panelHeading');

  /** Latched: once shown, the panel stays until the sign-in redirect. */
  protected readonly visible = signal(false);
  /** Retained only to announce whose session expired; cleared with the store. */
  protected readonly expiredEmail = signal<string | null>(null);

  constructor() {
    // Follow the authoritative store: an `EXPIRED` state latches the
    // panel; for `ACTIVE`/`LOCKED` sessions schedule the presentation
    // timer at the absolute 12-hour expiry instant.
    effect(() => {
      if (this.visible()) return;
      const session = this.store.session();
      if (!session || session.status === 'UNAUTHENTICATED') return;

      if (session.status === 'EXPIRED') {
        this.latchExpired(session.email);
        return;
      }
      if (session.status !== 'ACTIVE' && session.status !== 'LOCKED') {
        this.clearExpiryTimer();
        return;
      }

      const age = evaluateAuthSessionAge({
        authenticatedAt: session.authenticatedAt,
        now: new Date().toISOString(),
      });
      const remainingMs = AUTH_SESSION_MAX_AGE_MS - age.ageMs;
      if (remainingMs <= 0) {
        this.latchExpired(session.actor.email);
        return;
      }
      this.scheduleExpiry(remainingMs, session);
    });

    // Deterministic heading focus once the panel appears (announced once
    // via the live region rendered with it).
    effect(() => {
      if (this.visible()) {
        this.panelHeading()?.nativeElement.focus();
      }
    });

    this.destroyRef.onDestroy(() => this.clearExpiryTimer());
  }

  protected goToSignIn(): void {
    this.store.clear();
    void this.router.navigateByUrl('/auth/sign-in');
  }

  /** Latches the outcome visible and clears protected session state. */
  private latchExpired(email: string): void {
    if (this.visible()) return;
    this.clearExpiryTimer();
    this.expiredEmail.set(email);
    this.visible.set(true);
    this.store.clear();
  }

  private scheduleExpiry(
    remainingMs: number,
    session: Extract<AuthSessionState, { status: 'ACTIVE' | 'LOCKED' }>,
  ): void {
    this.clearExpiryTimer();
    this.expiryTimer = setTimeout(() => {
      // Re-read: the session may have been refreshed, locked, unlocked,
      // or signed out since scheduling; only expire the same session at
      // or past its absolute age.
      const current = this.store.session();
      if (
        current &&
        (current.status === 'ACTIVE' || current.status === 'LOCKED') &&
        current.id === session.id
      ) {
        const age = evaluateAuthSessionAge({
          authenticatedAt: current.authenticatedAt,
          now: new Date().toISOString(),
        });
        if (age.expired) {
          this.latchExpired(current.actor.email);
          return;
        }
        this.scheduleExpiry(AUTH_SESSION_MAX_AGE_MS - age.ageMs, current);
      }
    }, remainingMs);
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}
