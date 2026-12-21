import { TestBed } from '@angular/core/testing';
import { AuthSessionStore } from '@console/data-access';
import type { ActiveSessionState } from '@console/domain';
import { provideTransloco } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { RateLimitedOutcome } from './rate-limited-outcome';

const NOW = Date.now();

const activeSession: ActiveSessionState = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor: {
    scope: 'WORKSPACE',
    userId: 'user-1',
    email: 'cashier@example.com',
    workspaceId: 'ws-default',
    workspaceRole: 'CASHIER',
  },
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW).toISOString(),
};

const rateLimitedStrings = {
  rateLimited: 'Too many attempts. Try again later.',
  cooldown: 'Try again in {{seconds}} seconds.',
  announcement:
    'Too many attempts. Please wait for the cooldown to end, then try again.',
};

const enJson = {
  auth: { phase00RateLimited: rateLimitedStrings },
  shell: { auth: { phase00RateLimited: rateLimitedStrings } },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideTransloco({
        loader: MockTranslocoLoader,
        config: {
          availableLangs: ['en'],
          defaultLang: 'en',
          fallbackLang: 'en',
        },
      }),
      AuthSessionStore,
    ],
  });
  const store = TestBed.inject(AuthSessionStore);
  store.set(activeSession);
  return store;
}

function createFixture() {
  const fixture = TestBed.createComponent(RateLimitedOutcome);
  fixture.detectChanges();
  return fixture;
}

function element(fixture: ReturnType<typeof createFixture>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

function setSeconds(
  fixture: ReturnType<typeof createFixture>,
  seconds: number | null,
): void {
  fixture.componentRef.setInput('seconds', seconds);
  fixture.detectChanges();
}

describe('RateLimitedOutcome', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders nothing while no cooldown is active and has no submit operation', () => {
    setup();
    const fixture = createFixture();
    setSeconds(fixture, null);
    fixture.detectChanges();

    const el = element(fixture);
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(el.textContent).not.toContain('Too many attempts');
  });

  it('renders the countdown once, announces once, focuses the heading, and hides the ticking badge', async () => {
    setup();
    const fixture = createFixture();
    setSeconds(fixture, 30);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = element(fixture);
    expect(el.textContent).toContain('Too many attempts');
    expect(el.textContent).toContain('Try again in 30 seconds');
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(el.querySelectorAll('[aria-live="polite"]').length).toBe(1);
    // The ticking countdown is hidden from assistive tech so it is not
    // re-announced every second.
    expect(el.querySelector('[aria-hidden="true"]')).toBeTruthy();
    expect(document.activeElement).toBe(el.querySelector('div[tabindex="-1"]'));
  });

  it('updates the remaining seconds without refocusing while the cooldown ticks', async () => {
    setup();
    const fixture = createFixture();
    setSeconds(fixture, 30);
    fixture.detectChanges();
    await fixture.whenStable();
    const heading = element(fixture).querySelector('div[tabindex="-1"]');
    expect(document.activeElement).toBe(heading);

    setSeconds(fixture, 10);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(element(fixture).textContent).toContain('Try again in 10 seconds');
    expect(element(fixture).querySelectorAll('[aria-live="polite"]').length).toBe(1);
    expect(document.activeElement).toBe(heading);
  });

  it('resets the focus on hide and refocuses on the next appearance', async () => {
    setup();
    const fixture = createFixture();
    setSeconds(fixture, 30);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(
      element(fixture).querySelector('div[tabindex="-1"]'),
    );

    setSeconds(fixture, null);
    fixture.detectChanges();
    expect(element(fixture).querySelector('div[tabindex="-1"]')).toBeNull();

    setSeconds(fixture, 15);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.activeElement).toBe(
      element(fixture).querySelector('div[tabindex="-1"]'),
    );
  });

  it('never clears, locks, or promotes the retained session', async () => {
    const store = setup();
    const fixture = createFixture();
    setSeconds(fixture, 30);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(store.session()?.status).toBe('ACTIVE');
    expect(store.session()?.id).toBe('phase00-session-1');
  });
});