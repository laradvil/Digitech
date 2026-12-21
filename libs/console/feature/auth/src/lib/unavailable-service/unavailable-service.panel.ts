import { A11yModule } from '@angular/cdk/a11y';
import {
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { PageHeader, PosCyberSurfaceDirective } from '@shared/ui-common';

import { toRevokedSessionState } from '../denied/denied-outcome.panel';
import { toExpiredSessionState } from '../session-expired/session-expired.panel';
import { UnavailableOutcome } from '../unavailable/unavailable-outcome';

const CHECK_TIMEOUT_MS = 15_000;

/**
 * Shell-hosted unavailable-service panel (`FRONTEND-SCREENS.md` §3.11,
 * `FRONTEND-STATE-MACHINE.md` §5.11).
 *
 * Runs the shell-driven protected operation - session revalidation via
 * `Phase00AuthRepo.refreshSession` - for the retained `ACTIVE`/`LOCKED`
 * session (once per session id). If the trusted authorization check
 * cannot complete (`SERVICE_UNAVAILABLE` or a transport failure), the
 * retryable unavailable outcome renders over the protected surface:
 * the retained session is never cleared, locked, or promoted, and no
 * cached success is implied. Retry re-submits the same `refreshSession`
 * operation with the same stable idempotency key (cleared only when a
 * boundary outcome yields a session state); it never signs in or
 * unlocks from cached state. Terminal boundary outcomes transition the
 * store through the existing §3.7/§3.8 derivations so those panels and
 * sign-in handling own them. Adoption is limited to this shell-driven
 * protected operation; per-feature business screens adopt the shared
 * surface later.
 */
@Component({
  selector: 'pos-console-feature-auth-unavailable-service-panel',
  templateUrl: './unavailable-service.panel.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    A11yModule,
    MatProgressBarModule,
    PageHeader,
    PosCyberSurfaceDirective,
    TranslocoDirective,
    UnavailableOutcome,
  ],
})
export class UnavailableServicePanel {
  private readonly auth = inject(Phase00AuthRepo, { optional: true });
  private readonly store = inject(AuthSessionStore);
  private readonly destroyRef = inject(DestroyRef);

  private controller: AbortController | null = null;
  private timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  private idempotencyKey: string | null = null;
  private checkedSessionId: string | null = null;

  protected readonly unavailable = signal(false);
  protected readonly checking = signal(false);

  constructor() {
    // One revalidation per session id; a boundary-confirmed session
    // state (including a new sign-in's id) re-arms the check.
    effect(() => {
      const session = this.store.session();
      if (
        !session ||
        (session.status !== 'ACTIVE' && session.status !== 'LOCKED')
      ) {
        return;
      }
      if (this.checkedSessionId === session.id) return;
      this.checkedSessionId = session.id;
      void this.check(session.id);
    });

    this.destroyRef.onDestroy(() => {
      this.controller?.abort();
      if (this.timeoutHandle !== null) {
        clearTimeout(this.timeoutHandle);
        this.timeoutHandle = null;
      }
    });
  }

  /** Retry: re-submits the same operation with the same stable key. */
  protected retry(): void {
    if (this.checking()) return;
    const session = this.store.session();
    if (!session || (session.status !== 'ACTIVE' && session.status !== 'LOCKED')) {
      return;
    }
    void this.check(session.id);
  }

  private async check(sessionId: string): Promise<void> {
    const auth = this.auth;
    if (!auth || this.checking()) return;

    this.checking.set(true);
    this.idempotencyKey ??= crypto.randomUUID();

    const controller = new AbortController();
    this.controller = controller;
    this.timeoutHandle = setTimeout(
      () => controller.abort(),
      CHECK_TIMEOUT_MS,
    );
    try {
      const result = await auth.refreshSession(
        { sessionId, idempotencyKey: this.idempotencyKey },
        { signal: controller.signal },
      );
      // Signed out / switched while in flight: a late result must not
      // resurrect (or transition) a session the user explicitly exited.
      const current = this.store.session();
      if (
        !current ||
        current.status === 'UNAUTHENTICATED' ||
        current.id !== sessionId
      ) {
        return;
      }
      if (result.outcome === 'SUCCEEDED') {
        // Boundary-authoritative state only - never a local promotion.
        this.idempotencyKey = null;
        this.unavailable.set(false);
        this.store.set(result.value);
        return;
      }
      switch (result.error.code) {
        case 'SESSION_EXPIRED': {
          this.idempotencyKey = null;
          this.unavailable.set(false);
          const expired = toExpiredSessionState(this.store.session());
          if (expired) {
            this.store.set(expired);
          } else {
            this.store.clear();
          }
          return;
        }
        case 'SESSION_REVOKED': {
          this.idempotencyKey = null;
          this.unavailable.set(false);
          const revoked = toRevokedSessionState(this.store.session());
          if (revoked) {
            this.store.set(revoked);
          } else {
            this.store.clear();
          }
          return;
        }
        case 'UNAUTHENTICATED':
          this.idempotencyKey = null;
          this.unavailable.set(false);
          this.store.clear();
          return;
        default:
          // SERVICE_UNAVAILABLE and any other non-terminal failure:
          // fail-safe unavailable outcome, session retained untouched,
          // key retained for the retry.
          this.unavailable.set(true);
      }
    } catch {
      // Transport failure/timeout: same fail-safe outcome, key retained.
      this.unavailable.set(true);
    } finally {
      if (this.timeoutHandle !== null) {
        clearTimeout(this.timeoutHandle);
        this.timeoutHandle = null;
      }
      if (this.controller === controller) {
        this.controller = null;
      }
      this.checking.set(false);
    }
  }
}
