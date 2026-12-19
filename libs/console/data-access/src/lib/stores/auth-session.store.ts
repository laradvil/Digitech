import { Injectable, signal } from '@angular/core';
import type { AuthSessionState } from '@console/domain';

const SESSION_ID_STORAGE_KEY = 'pos.phase00.session.id';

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

  readonly session = this.current.asReadonly();

  set(session: AuthSessionState): void {
    this.current.set(session);
    this.writeSessionId(session);
  }

  clear(): void {
    this.current.set(null);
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

/** Reads the persisted (opaque) session id, if any. */
export function readPersistedSessionId(): string | null {
  try {
    return globalThis.sessionStorage?.getItem(SESSION_ID_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}
