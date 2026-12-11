import { InjectionToken } from '@angular/core';
import { Id } from '@lib/console-domain';

export interface MockDataOptions {
  /** Fake network delay, so loading states are visible while building the UI. */
  latencyMs: number;
  /** Probability [0..1] of simulated API failure. */
  failureRate: number;
  /** Persist mock database state in localStorage across reloads. */
  persistDb: boolean;
  /** Signed-in user at startup, or null to start as a guest. */
  initialUserId: Id | null;
  /**
   * Remember mock identity and lock state across reloads. Older identity-only
   * records restore as unlocked.
   */
  persistUser: boolean;
}

export const MOCK_DATA_OPTIONS = new InjectionToken<MockDataOptions>(
  'MOCK_DATA_OPTIONS',
);
