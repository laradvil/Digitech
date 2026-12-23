import { InjectionToken } from '@angular/core';
import type { FirebaseOptions } from 'firebase/app';

/**
 * Runtime Firebase web configuration for the production adapter.
 * Supplied by the composition root; never hard-code project keys in
 * feature code. An absent/empty configuration fails safe: operations
 * resolve to `SERVICE_UNAVAILABLE` instead of throwing at startup.
 */
export const FIREBASE_WEB_CONFIG = new InjectionToken<FirebaseOptions>(
  'FIREBASE_WEB_CONFIG',
  { factory: () => ({}) },
);
