import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { AuthOperationError, AuthSessionState } from '@console/domain';
import { Phase00AuthRepo } from '../repos/phase00-auth.repo';
import { AuthSessionStore, readPersistedSessionId } from './auth-session.store';

/**
 * Startup revalidation for the persisted Phase 00 session id.
 *
 * On reload the in-memory store is empty; the persisted (opaque) session
 * id is revalidated through `Phase00AuthRepo.refreshSession`
 * (`FRONTEND-STATE-MACHINE.md` §Reload behavior). A valid, unlocked
 * session restores context; an expired/revoked session clears the
 * store so the sign-in entry applies. Offline failures retain the
 * snapshot via `readSession` until a normal expiry/lock check.
 */
@Injectable({ providedIn: 'root' })
export class AuthSessionBootstrap {
  private readonly repo = inject(Phase00AuthRepo, { optional: true });
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);

  bootstrap(): void {
    const repo = this.repo;
    if (!repo) return;
    const sessionId = readPersistedSessionId();
    if (!sessionId) return;

    void repo
      .refreshSession({
        sessionId,
        idempotencyKey: crypto.randomUUID(),
      })
      .then((result) => {
        if (result.outcome === 'SUCCEEDED') {
          this.restoreSession(result.value);
          return;
        }
        if (
          result.error.code === 'SESSION_EXPIRED' ||
          result.error.code === 'SESSION_REVOKED'
        ) {
          // §3.7/§3.8: restore the terminal state when the boundary can
          // still describe it, so the session-expired / denied-outcome
          // panel renders instead of a silent clear; any other read
          // outcome keeps the previous clear behaviour.
          const terminalStatus =
            result.error.code === 'SESSION_EXPIRED' ? 'EXPIRED' : 'REVOKED';
          return repo
            .readSession({ sessionId })
            .then((readResult) => {
              if (
                readResult?.outcome === 'SUCCEEDED' &&
                readResult.value.status === terminalStatus
              ) {
                this.restoreSession(readResult.value);
              } else {
                this.store.clear();
              }
            })
            .catch(() => this.store.clear());
        }
        if (isTerminalSessionError(result.error)) {
          this.store.clear();
          return;
        }
        // Transient failure (e.g. offline): retain the snapshot.
        return repo
          .readSession({ sessionId })
          .then((readResult) => {
            if (readResult.outcome === 'SUCCEEDED') {
              this.restoreSession(readResult.value);
            }
          });
      })
      .catch(() => {
        // Network failure: retain the stored session per POLICY §9.
      });
  }

  private restoreSession(session: AuthSessionState): void {
    this.store.set(session);
    if (session.status === 'ACTIVE') {
      void this.router.navigateByUrl('/console');
    } else if (session.status === 'MFA_PENDING') {
      void this.router.navigateByUrl('/auth/admin-mfa');
    } else if (session.status === 'LOCKED') {
      void this.router.navigateByUrl('/signin:lock');
    }
  }
}

function isTerminalSessionError(error: AuthOperationError): boolean {
  return (
    error.code === 'SESSION_EXPIRED' ||
    error.code === 'SESSION_REVOKED' ||
    error.code === 'UNAUTHENTICATED'
  );
}
