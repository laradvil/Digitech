import { TestBed } from '@angular/core/testing';
import { AuthSessionStore } from '@console/data-access';
import type { ActiveSessionState } from '@console/domain';
import { provideTransloco } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { UnavailableOutcome } from './unavailable-outcome';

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

const unavailableStrings = {
  status: 'Service unavailable',
  title: 'Service unavailable',
  description:
    'You are offline. The session is unchanged; try again when connection is restored.',
  announcement:
    'Service unavailable. The session is unchanged; try again when connection is restored.',
  retry: 'Retry',
};

const enJson = {
  auth: { phase00Unavailable: unavailableStrings },
  shell: { auth: { phase00Unavailable: unavailableStrings } },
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
  const fixture = TestBed.createComponent(UnavailableOutcome);
  fixture.detectChanges();
  return fixture;
}

function element(fixture: ReturnType<typeof createFixture>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

describe('UnavailableOutcome', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders nothing while hidden and has no submit operation', () => {
    setup();
    const fixture = createFixture();
    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();

    const el = element(fixture);
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(el.textContent).not.toContain('Service unavailable');
  });

  it('announces once, focuses the heading, and has no submit operation on appearance', async () => {
    setup();
    const fixture = createFixture();
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = element(fixture);
    expect(el.textContent).toContain('Service unavailable');
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(el.querySelectorAll('[aria-live="polite"]').length).toBe(1);
    expect(document.activeElement).toBe(el.querySelector('div[tabindex="-1"]'));
  });

  it('never clears, locks, or promotes the retained session', async () => {
    const store = setup();
    const fixture = createFixture();
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(store.session()?.status).toBe('ACTIVE');
    expect(store.session()?.id).toBe('phase00-session-1');
  });

  it('renders a Retry button only for protected operations and emits/respects retryDisabled', async () => {
    setup();
    const fixture = createFixture();
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('showRetry', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = element(fixture);
    const button = el.querySelector('button') as HTMLButtonElement;
    expect(button).toBeTruthy();
    expect(button.textContent).toContain('Retry');

    let emitted = 0;
    (fixture.componentInstance as any).retry.subscribe(() => emitted++);
    button.click();
    expect(emitted).toBe(1);

    fixture.componentRef.setInput('retryDisabled', true);
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    button.click();
    expect(emitted).toBe(1);
  });
});