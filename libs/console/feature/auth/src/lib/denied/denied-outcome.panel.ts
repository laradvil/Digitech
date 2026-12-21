import { A11yModule } from '@angular/cdk/a11y';
import {
  Component,
  ElementRef,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { AuthSessionStore } from '@console/data-access';
import type {
  AuthOperationErrorCode,
  AuthSessionState,
  RevokedSessionState,
} from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  EmptyState,
  PageHeader,
  PosCyberSurfaceDirective,
  StatusBadge,
} from '@shared/ui-common';

/** Workspace-scoped typed denial codes (`AUTHZ-03`-`AUTHZ-06`). */
export type WorkspaceDenialCode = Extract<
  AuthOperationErrorCode,
  'FORBIDDEN' | 'CONFLICT'
>;

/**
 * Derives the `REVOKED` store state a host surface transitions to when a
 * protected operation reports identity-level `SESSION_REVOKED` (§3.8),
 * retaining the session identity. Returns `null` for states that carry
 * no revocable session (the host then keeps its previous behaviour).
 */
export function toRevokedSessionState(
  session: AuthSessionState | null,
): RevokedSessionState | null {
  if (!session) return null;
  if (session.status === 'REVOKED') return session;
  if (session.status === 'ACTIVE' || session.status === 'LOCKED') {
    return {
      status: 'REVOKED',
      id: session.id,
      userId: session.actor.userId,
      email: session.actor.email,
      authenticatedAt: session.authenticatedAt,
      expiresAt: session.expiresAt,
    };
  }
  return null;
}

/**
 * Suspended/revoked denied-outcome panel (`FRONTEND-SCREENS.md` §3.8,
 * `FRONTEND-STATE-MACHINE.md` §5.8).
 *
 * Two deliberately distinct modes:
 *
 * - Identity-level revocation/suspension: when the store session is
 *   `REVOKED` (boundary state from `refreshSession`/`readSession`, or a
 *   host surface's translation of a `SESSION_REVOKED` operation failure),
 *   the host clears the session store/protected state and navigates to
 *   sign-in - once, with no unlock offer and no rendered panel. This is
 *   not the session-expired outcome (§3.7) and never infers a cause.
 * - Workspace-scoped typed denials: when the host surface passes a
 *   `FORBIDDEN`/`CONFLICT` code via `code`, a terminal denied panel
 *   renders on the current surface (overlay, no submitting operation, no
 *   retry implying a new authorization decision, no automatic redirect)
 *   with generic copy driven only by the typed code. The session is
 *   retained. Membership-suspension surfaces remain operator-facing and
 *   are covered by this same generic denial rendering.
 *
 * Hosted by the shell over protected surfaces (like the lock overlay
 * and session-expired panel) or embedded per-surface on protected
 * routes outside the shell.
 */
@Component({
  selector: 'pos-console-feature-auth-denied-panel',
  templateUrl: './denied-outcome.panel.html',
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
export class DeniedOutcomePanel {
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);

  private handledRevocation = false;

  /** Workspace-scoped typed denial to render, or `null` for none. */
  readonly code = input<WorkspaceDenialCode | null>(null);

  private readonly panelHeading =
    viewChild<ElementRef<HTMLElement>>('panelHeading');

  constructor() {
    // Identity-level: follow the authoritative store once - clear
    // protected state and land on sign-in (never unlock).
    effect(() => {
      const session = this.store.session();
      if (this.handledRevocation || session?.status !== 'REVOKED') return;
      this.handledRevocation = true;
      this.store.clear();
      void this.router.navigateByUrl('/auth/sign-in');
    });

    // Deterministic heading focus when a workspace denial renders
    // (announced once via the live region rendered with it).
    effect(() => {
      if (this.code()) {
        this.panelHeading()?.nativeElement.focus();
      }
    });
  }

  protected goToConsole(): void {
    void this.router.navigateByUrl('/console');
  }
}
