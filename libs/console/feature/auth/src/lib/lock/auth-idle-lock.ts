import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import {
  evaluateAuthIdleLock,
  type ActiveSessionState,
} from '@console/domain';

import { toRevokedSessionState } from '../denied/denied-outcome.panel';
import { toExpiredSessionState } from '../session-expired/session-expired.panel';

const IDLE_LOCK_CHECK_INTERVAL_MS = 15_000;
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'focusin'] as const;

/**
 * 15-minute idle auto-lock scheduler (`POLICY.md` §9, `SESS-01`).
 *
 * While the session is `ACTIVE`, tracks local user activity and compares
 * the latest activity (local or the boundary's `lastActivityAt`) against
 * `AUTH_SESSION_IDLE_LOCK_MS` via `evaluateAuthIdleLock`. At the threshold
 * it locks through `Phase00AuthRepo.lockSession` with one stable
 * idempotency key (a retry replays the boundary's stored result instead of
 * applying twice) and the store transitions to `LOCKED`, which renders the
 * lock overlay. The scheduler keeps polling, so it resumes naturally once
 * the session is unlocked again.
 */
@Injectable({ providedIn: 'root' })
export class AuthIdleLockScheduler {
  private readonly store = inject(AuthSessionStore);
  private readonly repo = inject(Phase00AuthRepo, { optional: true });
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private interval: ReturnType<typeof setInterval> | null = null;
  // Zero until real user activity is observed, so the boundary's
  // `lastActivityAt` alone determines idleness right after startup.
  private lastLocalActivityAt = 0;
  private lockIdempotencyKey: string | null = null;
  private locking = false;
  private controller: AbortController | null = null;

  private readonly markActivity = (): void => {
    if (this.store.session()?.status === 'ACTIVE') {
      this.lastLocalActivityAt = Date.now();
    }
  };

  start(): void {
    if (this.interval !== null) return;
    this.interval = setInterval(
      () => void this.check(),
      IDLE_LOCK_CHECK_INTERVAL_MS,
    );
    for (const event of ACTIVITY_EVENTS) {
      this.document.addEventListener(event, this.markActivity, {
        passive: true,
      });
    }
    this.destroyRef.onDestroy(() => this.stop());
  }

  stop(): void {
    // Cancellation (§6.6): abort any in-flight lock attempt so a late
    // result cannot transition the store after teardown.
    this.controller?.abort();
    this.controller = null;
    if (this.interval !== null) {
      clearInterval(this.interval);
      this.interval = null;
    }
    for (const event of ACTIVITY_EVENTS) {
      this.document.removeEventListener(event, this.markActivity);
    }
  }

  private async check(): Promise<void> {
    const session = this.store.session();
    if (session?.status !== 'ACTIVE' || this.locking) return;
    const repo = this.repo;
    if (!repo) return;

    const boundaryActivity = Date.parse(session.lastActivityAt);
    const lastActivityAt = new Date(
      Number.isFinite(boundaryActivity)
        ? Math.max(this.lastLocalActivityAt, boundaryActivity)
        : this.lastLocalActivityAt,
    ).toISOString();
    const evaluation = evaluateAuthIdleLock({
      lastActivityAt,
      now: new Date().toISOString(),
    });
    if (!evaluation.locked) return;

    await this.lock(session);
  }

  /** Manual lock entry (e.g. shell topbar): same boundary path as idle. */
  async lockNow(): Promise<void> {
    const session = this.store.session();
    if (session?.status !== 'ACTIVE') return;
    await this.lock(session);
  }

  private async lock(session: ActiveSessionState): Promise<void> {
    if (this.locking) return;
    const repo = this.repo;
    if (!repo) return;

    this.locking = true;
    this.lockIdempotencyKey ??= crypto.randomUUID();
    const controller = new AbortController();
    this.controller = controller;
    try {
      const result = await repo.lockSession(
        {
          sessionId: session.id,
          idempotencyKey: this.lockIdempotencyKey,
        },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      // Signed out / switched while in flight: a late result must not
      // resurrect a session the user explicitly exited (§6.5/§6.6).
      const current = this.store.session();
      if (
        !current ||
        current.status === 'UNAUTHENTICATED' ||
        current.id !== session.id
      ) {
        return;
      }
      if (result.outcome === 'SUCCEEDED') {
        this.lockIdempotencyKey = null;
        this.store.setLockReason('idle');
        this.store.set(result.value);
        return;
      }
      if (result.error.code === 'SESSION_EXPIRED') {
        this.lockIdempotencyKey = null;
        // §3.7: transition to `EXPIRED` (derived from the session this
        // check started with) so the session-expired panel latches
        // instead of a silent clear; the panel clears the store.
        const expired = toExpiredSessionState(session);
        if (expired) {
          this.store.set(expired);
        } else {
          this.store.clear();
        }
      } else if (result.error.code === 'SESSION_REVOKED') {
        this.lockIdempotencyKey = null;
        // §3.8: transition to `REVOKED` so the denied-outcome host
        // clears protected state and lands on sign-in (never unlock).
        const revoked = toRevokedSessionState(session);
        if (revoked) {
          this.store.set(revoked);
        } else {
          this.store.clear();
        }
      } else if (result.error.code === 'UNAUTHENTICATED') {
        this.lockIdempotencyKey = null;
        // The trusted boundary already invalidated the session; the
        // overlay's sign-in redirect is driven from the store.
        this.store.clear();
      }
      // Any other failure (e.g. offline SERVICE_UNAVAILABLE) retains
      // the session and the idempotency key, so the next check retries
      // the same lock operation safely (§3.9).
    } catch {
      // Timeout/transport error: keep the key so the retry replays the
      // same operation safely.
    } finally {
      if (this.controller === controller) {
        this.controller = null;
      }
      this.locking = false;
    }
  }
}
