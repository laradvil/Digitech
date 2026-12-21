import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { AuthSessionStore } from '@console/data-access';
import type {
  ActiveSessionState,
  AuthSessionState,
  RevokedSessionState,
} from '@console/domain';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DeniedOutcomePanel } from './denied-outcome.panel';

const NOW = Date.now();

const actor = {
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'cashier@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'CASHIER',
} as const;

const activeSession: ActiveSessionState = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(NOW).toISOString(),
};

const revokedSession: RevokedSessionState = {
  status: 'REVOKED',
  id: 'phase00-session-1',
  userId: 'user-1',
  email: 'cashier@example.com',
  authenticatedAt: new Date(NOW - 60_000).toISOString(),
  expiresAt: new Date(NOW + 12 * 3600_000).toISOString(),
};

const enJson = {
  auth: {
    phase00Denied: {
      panelLabel: 'Access denied',
      title: 'Access Denied',
      subtitle: 'This action is not available with your current access.',
      tag: 'DENIED',
      statusForbidden: 'Forbidden',
      statusConflict: 'Conflict',
      announcement:
        'Access denied. This action is not available with your current access.',
      emptyTitle: 'Access denied',
      emptyDescription:
        'You do not have access to complete this action. Return to the console; your session is unchanged.',
      exit: 'Back to Console',
    },
  },
  shell: {
    auth: {
      phase00Denied: {
        panelLabel: 'Access denied',
        title: 'Access Denied',
        subtitle: 'This action is not available with your current access.',
        tag: 'DENIED',
        statusForbidden: 'Forbidden',
        statusConflict: 'Conflict',
        announcement:
          'Access denied. This action is not available with your current access.',
        emptyTitle: 'Access denied',
        emptyDescription:
          'You do not have access to complete this action. Return to the console; your session is unchanged.',
        exit: 'Back to Console',
      },
    },
  },
};

class MockTranslocoLoader {
  getTranslation() {
    return of(enJson);
  }
}

interface TestedDeniedPanel {
  code: any;
  goToConsole(): void;
}

function setup() {
  const navigateByUrl = vi.fn(() => Promise.resolve(true));
  TestBed.configureTestingModule({
    providers: [
      { provide: Router, useValue: { navigateByUrl } },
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
  return { navigateByUrl, store };
}

function createFixture() {
  const fixture = TestBed.createComponent(DeniedOutcomePanel);
  fixture.detectChanges();
  return fixture;
}

function panel(fixture: ReturnType<typeof createFixture>): TestedDeniedPanel {
  return fixture.componentInstance as unknown as TestedDeniedPanel;
}

function element(fixture: ReturnType<typeof createFixture>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

describe('DeniedOutcomePanel', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('clears the store and lands on sign-in for identity REVOKED (never unlock)', async () => {
    const { navigateByUrl, store } = setup();
    store.set(revokedSession);
    const fixture = createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    const el = element(fixture);
    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(el.textContent).not.toContain('Unlock');
  });

  it.each(['FORBIDDEN', 'CONFLICT'])(
    'renders a terminal generic workspace denial for %s without redirecting or clearing',
    async (code) => {
      const { navigateByUrl, store } = setup();
      store.set(activeSession);
      const fixture = createFixture();
      fixture.componentRef.setInput('code', code);
      fixture.detectChanges();
      await fixture.whenStable();

      const el = element(fixture);
      expect(el.querySelector('[role="dialog"]')).toBeTruthy();
      expect(el.querySelectorAll('button').length).toBe(1);
      expect(store.session()?.status).toBe('ACTIVE');
      expect(navigateByUrl).not.toHaveBeenCalled();

      const exit = el.querySelector('button') as HTMLButtonElement;
      expect(exit.textContent).toContain('Back to Console');
      exit.click();
      fixture.detectChanges();
      expect(navigateByUrl).toHaveBeenCalledWith('/console');

      expect(el.textContent).toContain(
        code === 'FORBIDDEN' ? 'Forbidden' : 'Conflict',
      );
      expect(el.textContent).not.toMatch(
        /cross-workspace|privilege|pending workspace|last\.?owner|suspension|suspended|revoked/i,
      );

      const live = el.querySelectorAll('[aria-live="polite"]');
      expect(live.length).toBe(1);
      expect(document.activeElement).toBe(el.querySelector('div[tabindex="-1"]'));
    },
  );

  it('gives identity revocation precedence over a workspace denial code', async () => {
    const { navigateByUrl, store } = setup();
    store.set(revokedSession);
    const fixture = createFixture();
    fixture.componentRef.setInput('code', 'FORBIDDEN');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(store.session()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });

  it('labels the dialog with the heading and keeps the live region separate', async () => {
    const { store } = setup();
    store.set(activeSession);
    const fixture = createFixture();
    fixture.componentRef.setInput('code', 'FORBIDDEN');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = element(fixture);
    const dialog = el.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.getAttribute('aria-labelledby')).toBe('pos-denied-heading');
    const heading = el.querySelector('#pos-denied-heading') as HTMLElement;
    expect(heading).toBeTruthy();
    expect(heading.getAttribute('tabindex')).toBe('-1');
    const live = el.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live).toBeTruthy();
    expect(live.id).toBe('');
  });
});