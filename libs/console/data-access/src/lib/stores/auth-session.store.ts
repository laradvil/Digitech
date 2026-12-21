import { computed, Injectable, signal } from '@angular/core';
import type { AuthSessionState } from '@console/domain';

import type { Phase00AuthRepo } from '../repos/phase00-auth.repo';

const SESSION_ID_STORAGE_KEY = 'pos.phase00.session.id';

/** Why the current session is locked (drives the overlay announcement). */
export type SessionLockReason = 'idle' | 'manual';

/**
 * Shared Phase 00 session store.
 *
 * Holds the last session state the trusted boundary returned for this
 * browser session. Route guards and screens read it; nothing is inferred
 * locally (`FRONTEND-STATE-MACHINE.md` §6). The opaque session id is
 * persisted (convenience only) so a reload can revalidate through
 * `Phase00AuthRepo.refreshSession` at startup (`AuthSessionBootstrap`).
 */
@Injectable({ providedIn: 'root' })
export class AuthSessionStore {
  private readonly current = signal<AuthSessionState | null>(null);
  private readonly reason = signal<SessionLockReason | null>(null);

  readonly session = this.current.asReadonly();

  /** True while the trusted boundary reports the session as `LOCKED`. */
  readonly isLocked = computed(
    () => this.current()?.status === 'LOCKED',
  );

  /** Why the session locked, when known (cleared on unlock/sign-out). */
  readonly lockReason = this.reason.asReadonly();

  /**
   * Sensitive background refreshes (orders polling, stats, ...) must stay
   * paused while locked (`FRONTEND-STATE-MACHINE.md` §5.6). Stores gate
   * their loaders on this instead of only `currentUser() !== null`.
   */
  readonly backgroundRefreshEnabled = computed(
    () => !this.isLocked(),
  );

  setLockReason(reason: SessionLockReason | null): void {
    this.reason.set(reason);
  }

  set(session: AuthSessionState): void {
    this.current.set(session);
    if (session.status !== 'LOCKED') {
      this.reason.set(null);
    }
    this.writeSessionId(session);
  }

  clear(): void {
    this.current.set(null);
    this.reason.set(null);
    this.writeSessionId({ status: 'UNAUTHENTICATED' });
  }

  private writeSessionId(session: AuthSessionState): void {
    try {
      if (session.status === 'UNAUTHENTICATED') {
        globalThis.sessionStorage?.removeItem(SESSION_ID_STORAGE_KEY);
      } else {
        globalThis.sessionStorage?.setItem(
          SESSION_ID_STORAGE_KEY,
          session.id,
        );
      }
    } catch {
      // Storage unavailable: reload-time revalidation degrades, the
      // in-memory session still works for this tab.
    }
  }
}

/**
 * Shared explicit sign-out for the Phase 00 session (§6.5): best-effort
 * boundary `signOut` (when a session and repo exist), then always
 * clears the store - identity/email context, lock reason, and the
 * persisted session id - so no protected screen remains reachable.
 * Callers that also own other surfaces (e.g. the legacy console)
 * clear those themselves and navigate to sign-in afterwards.
 */
export async function signOutPhase00Session(
  store: AuthSessionStore,
  repo: Phase00AuthRepo | null,
): Promise<void> {
  const session = store.session();
  if (session && session.status !== 'UNAUTHENTICATED' && repo) {
    try {
      await repo.signOut({
        sessionId: session.id,
        idempotencyKey: crypto.randomUUID(),
      });
    } catch {
      // Explicit exit still clears local identity below.
    }
  }
  store.clear();
}

/** Reads the persisted (opaque) session id, if any. */
export function readPersistedSessionId(): string | null {
  try {
    return globalThis.sessionStorage?.getItem(SESSION_ID_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}
