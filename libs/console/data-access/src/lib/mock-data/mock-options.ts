import { InjectionToken } from '@angular/core';
import { Id } from '@lib/shared-domain';

export interface MockOptions {
  /** Fake network delay, so loading states are visible while building the UI. */
  latencyMs: number;
  /** Probability [0..1] of simulated API failure. */
  failureRate: number;
  /** Persist mock database state in localStorage across reloads. */
  persistDb: boolean;
  /** Signed-in user at startup, or null to start as a guest. */
  initialUserId: Id | null;
  /** Remember the signed-in mock user across page reloads (localStorage). */
  persistUser: boolean;
}

export const MOCK_OPTIONS = new InjectionToken<MockOptions>('MOCK_OPTIONS');
