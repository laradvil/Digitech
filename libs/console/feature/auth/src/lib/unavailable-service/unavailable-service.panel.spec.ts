import { TestBed } from '@angular/core/testing';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import type { ActiveSessionState } from '@console/domain';
import { provideTransloco } from '@jsverse/transloco';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UnavailableServicePanel } from './unavailable-service.panel';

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

const serviceStrings = {
  panelLabel: 'Service unavailable',
  title: 'Service Unavailable',
  subtitle: 'Protected operations are temporarily unavailable.',
  tag: 'UNAVAILABLE',
  checking: 'Checking session…',
};

const enJson = {
  auth: {
    phase00Unavailable: unavailableStrings,
    phase00UnavailableService: serviceStrings,
  },
  shell: {
    auth: {
      phase00Unavailable: unavailableStrings,
      phase00UnavailableService: serviceStrings,
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedPanel {
  unavailable: any;
  checking: any;
  retry(): void;
}

function setup(refreshSession: any) {
  TestBed.configureTestingModule({
    providers: [
      { provide: Phase00AuthRepo, useValue: { refreshSession } },
      provideTransloco({
        loader: MockTranslocoLoader,
        config: {
          availableLangs: ['en'],
          defaultLang: 'en',
          fallbackLang: 'en',
        },
      }),
    ],
  });
  const store = TestBed.inject(AuthSessionStore);
  return { store, refreshSession };
}

function createFixture() {
  const fixture = TestBed.createComponent(UnavailableServicePanel);
  fixture.detectChanges();
  return fixture;
}

function panel(fixture: ReturnType<typeof createFixture>): TestedPanel {
  return fixture.componentInstance as unknown as TestedPanel;
}

function element(fixture: ReturnType<typeof createFixture>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

describe('UnavailableServicePanel', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the retryable overlay on SERVICE_UNAVAILABLE and retains the session without auto-retry', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { store } = setup(refreshSession);
    store.set(activeSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = element(fixture);
    expect(panel(fixture).unavailable()).toBe(true);
    expect(store.session()?.status).toBe('ACTIVE');
    expect(el.querySelector('[role="dialog"]')?.getAttribute('aria-modal')).toBe(
      'true',
    );
    expect(el.querySelectorAll('button').length).toBe(1);
    expect(el.textContent).toContain('Retry');
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(refreshSession.mock.calls[0][0].sessionId).toBe('phase00-session-1');
    expect(refreshSession.mock.calls[0][0].idempotencyKey).toBeTruthy();
  });

  it('retries with the same idempotency key and stores only the boundary state on success', async () => {
    const refreshSession = vi
      .fn()
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'SERVICE_UNAVAILABLE' },
      })
      .mockResolvedValueOnce({ outcome: 'SUCCEEDED', value: activeSession });
    const { store } = setup(refreshSession);
    store.set(activeSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();
    const key = refreshSession.mock.calls[0][0].idempotencyKey;

    panel(fixture).retry();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(refreshSession).toHaveBeenCalledTimes(2);
    expect(refreshSession.mock.calls[1][0].idempotencyKey).toBe(key);
    expect(store.session()).toEqual(activeSession);
    expect(panel(fixture).unavailable()).toBe(false);
  });

  it('keeps the session and key on repeated SERVICE_UNAVAILABLE retries', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    const { store } = setup(refreshSession);
    store.set(activeSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();
    const key = refreshSession.mock.calls[0][0].idempotencyKey;

    panel(fixture).retry();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(refreshSession).toHaveBeenCalledTimes(2);
    expect(refreshSession.mock.calls[1][0].idempotencyKey).toBe(key);
    expect(store.session()?.status).toBe('ACTIVE');
    expect(panel(fixture).unavailable()).toBe(true);
  });

  it('guards duplicate retries while a retry is in flight', async () => {
    let resolveRetry!: (value: any) => void;
    const refreshSession = vi
      .fn()
      .mockResolvedValueOnce({
        outcome: 'FAILED',
        error: { code: 'SERVICE_UNAVAILABLE' },
      })
      .mockImplementationOnce(
        () => new Promise((resolve) => (resolveRetry = resolve)),
      );
    const { store } = setup(refreshSession);
    store.set(activeSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    panel(fixture).retry();
    fixture.detectChanges();
    await fixture.whenStable();
    panel(fixture).retry(); // guarded while in flight
    fixture.detectChanges();
    await fixture.whenStable();
    expect(refreshSession).toHaveBeenCalledTimes(2);

    resolveRetry({ outcome: 'FAILED', error: { code: 'SERVICE_UNAVAILABLE' } });
    await fixture.whenStable();
    expect(refreshSession).toHaveBeenCalledTimes(2);
  });

  it('treats a transport failure as unavailable with the session and key retained', async () => {
    const refreshSession = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'));
    const { store } = setup(refreshSession);
    store.set(activeSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();
    const key = refreshSession.mock.calls[0][0].idempotencyKey;

    panel(fixture).retry();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(refreshSession).toHaveBeenCalledTimes(2);
    expect(refreshSession.mock.calls[1][0].idempotencyKey).toBe(key);
    expect(store.session()?.status).toBe('ACTIVE');
    expect(panel(fixture).unavailable()).toBe(true);
  });

  it.each([
    ['SESSION_EXPIRED', 'EXPIRED'],
    ['SESSION_REVOKED', 'REVOKED'],
    ['UNAUTHENTICATED', null],
  ] as const)(
    'delegates terminal %s to the existing outcome (store %s)',
    async (code, expected) => {
      const refreshSession = vi.fn().mockResolvedValue({
        outcome: 'FAILED',
        error: { code },
      });
      const { store } = setup(refreshSession);
      store.set(activeSession);
      const fixture = createFixture();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(panel(fixture).unavailable()).toBe(false);
      if (expected === null) {
        expect(store.session()).toBeNull();
      } else {
        expect(store.session()?.status).toBe(expected);
        expect(store.session()?.email).toBe('cashier@example.com');
      }
    },
  );

  it('a late SUCCEEDED after sign-out cannot resurrect the session', async () => {
    let resolveRefresh!: (value: any) => void;
    const refreshSession = vi.fn(
      () => new Promise((resolve) => (resolveRefresh = resolve)),
    );
    const { store } = setup(refreshSession);
    store.set(activeSession);
    const fixture = createFixture();
    fixture.detectChanges(); // starts the in-flight revalidation

    store.clear(); // explicit sign-out while in flight
    resolveRefresh({ outcome: 'SUCCEEDED', value: activeSession });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(store.session()).toBeNull();
  });

  it('focuses the outcome, announces once, and offers a keyboard-operable retry', async () => {
    const refreshSession = vi.fn().mockResolvedValue({
      outcome: 'FAILED',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
    setup(refreshSession);
    const store = TestBed.inject(AuthSessionStore);
    store.set(activeSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = element(fixture);
    expect(el.querySelectorAll('[aria-live="polite"]').length).toBe(1);
    expect(document.activeElement).toBe(el.querySelector('div[tabindex="-1"]'));
    const retry = el.querySelector('button') as HTMLButtonElement;
    expect(retry).toBeTruthy();
    expect(retry.textContent).toContain('Retry');
    retry.focus();
    expect(document.activeElement).toBe(retry);
  });
});