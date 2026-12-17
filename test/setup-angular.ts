import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import '@analogjs/vitest-angular/setup-serializers';
import { webcrypto } from 'node:crypto';

import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';

// jsdom does not expose WebCrypto; the mock data layer generates salts and
// activation codes with globalThis.crypto (getRandomValues/subtle).
if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
    writable: true,
  });
}

// Zoneless Angular test environment with automatic TestBed cleanup
// (reset between tests) via @analogjs/vitest-angular.
setupTestBed();
