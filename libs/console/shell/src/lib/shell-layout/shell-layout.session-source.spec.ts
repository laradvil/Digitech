import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { signal } from '@angular/core';
import {
  AuthRepo,
  AuthSessionStore,
  ConsoleTranslationCatalog,
  RoleAccessService,
  SessionReturnRouteService,
  UserPreferencesRepo,
} from '@console/data-access';
import {
  BreakpointService,
  GlassViewService,
  LocalizationService,
  LockScreenService,
  RouteTransitionService,
  SmoothScrollPreferenceService,
  ThemeService,
} from '@console/core';
import {
  DEFAULT_WORKSPACE_ID,
  type ActiveSessionState,
  type AuthSessionState,
} from '@console/domain';
import { ShellLoaderService, SmoothScrollViewport } from '@shared/ui-common';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { ShellLayout } from './shell-layout';

const NOW = '2026-12-20T00:00:00.000Z';

const ownerActor = {
  scope: 'WORKSPACE',
  userId: 'u-owner-1',
  email: 'owner@phase00.example.test',
  workspaceId: DEFAULT_WORKSPACE_ID,
  workspaceRole: 'OWNER',
} as const;

const ownerSession = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor: ownerActor,
  activeWorkspaceId: DEFAULT_WORKSPACE_ID,
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
} as const satisfies ActiveSessionState;

const lockedSession = {
  ...ownerSession,
  status: 'LOCKED',
  lockedAt: NOW,
} as AuthSessionState;

const expiredSession = {
  status: 'EXPIRED',
  id: 'phase00-session-1',
  userId: 'u-owner-1',
  email: 'owner@phase00.example.test',
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
} as AuthSessionState;

const legacyUser = {
  id: 'legacy-1',
  handle: 'legacy',
  displayName: 'Legacy User',
  email: 'legacy@example.test',
  role: 'OWNER',
  status: 'ACTIVE',
  workspaceId: DEFAULT_WORKSPACE_ID,
  avatarUrl: null,
  bio: null,
  createdAt: NOW,
} as const;

const noop = vi.fn();

// The shell lazily imports the feature-auth barrel; load the scheduler token
// dynamically here so the spec does not add a static import of that lazy lib.
let IdleLockScheduler: typeof import('@console/feature-auth').AuthIdleLockScheduler;

beforeAll(async () => {
  ({ AuthIdleLockScheduler: IdleLockScheduler } = await import(
    '@console/feature-auth'
  ));
});

interface SetupOptions {
  session: AuthSessionState | null;
  legacyUser: ReturnType<typeof signal<typeof legacyUser | null>>;
}

function setup(options: SetupOptions) {
  const navigateByUrl = vi.fn(async () => true);
  const router = {
    url: '/console/orders',
    navigateByUrl,
    parseUrl: (url: string) => url,
  };

  const access = {
    can: vi.fn(() => true),
    role: vi.fn(() => 'ADMIN' as const),
    permissions: vi.fn(() => new Set(['orders:read'])),
    landingRoute: vi.fn(() => '/console'),
    activeWorkspaceId: vi.fn(() => DEFAULT_WORKSPACE_ID),
  };

  const authRepo = {
    currentUser: options.legacyUser,
    requiresReauthentication: signal(false),
    sessionRevision: signal(0),
    activeWorkspaceId: signal(null),
  };

  const theme = {
    setMode: noop,
    setDensity: noop,
    resetAccents: noop,
    setAccentPreset: noop,
    isDarkMode: () => false,
    toggle: noop,
  };
  const i18n = {
    setLanguage: noop,
    setCurrencyCode: noop,
    language: signal('en'),
    catalogRevision: signal(0),
  };
  const transitions = { switchPreset: noop, setEnabled: noop };
  const smoothScroll = { setEnabled: noop };
  const glassView = { setEnabled: noop, enabled: signal(true) };
  const lockscreenPreferences = { applyPreferences: noop };
  const catalog = { refresh: noop };
  const preferences = { getForCurrentUser: async () => null };
  const idleScheduler = {
    start: noop,
    stop: noop,
    lockNow: vi.fn(async () => undefined),
  };

  TestBed.configureTestingModule({
    providers: [
      AuthSessionStore,
      { provide: IdleLockScheduler, useValue: idleScheduler },
      { provide: RoleAccessService, useValue: access },
      { provide: Router, useValue: router },
      { provide: AuthRepo, useValue: authRepo },
      { provide: BreakpointService, useValue: { lg: signal(true) } },
      { provide: ShellLoaderService, useValue: {} },
      { provide: UserPreferencesRepo, useValue: preferences },
      { provide: ThemeService, useValue: theme },
      { provide: GlassViewService, useValue: glassView },
      { provide: LocalizationService, useValue: i18n },
      { provide: RouteTransitionService, useValue: transitions },
      { provide: LockScreenService, useValue: lockscreenPreferences },
      { provide: ConsoleTranslationCatalog, useValue: catalog },
      { provide: SmoothScrollPreferenceService, useValue: smoothScroll },
      { provide: SmoothScrollViewport, useValue: {} },
      {
        provide: SessionReturnRouteService,
        useValue: { remember: noop },
      },
    ],
  });

  TestBed.overrideComponent(ShellLayout, {
    remove: { templateUrl: './shell-layout.html' },
    add: { template: '<router-outlet />' },
  });

  const store = TestBed.inject(AuthSessionStore);
  if (options.session) store.set(options.session);
  else store.clear();

  const fixture = TestBed.createComponent(ShellLayout);
  fixture.detectChanges();

  return {
    fixture,
    router: router as Router,
    navigateByUrl,
    access,
    idleScheduler,
    store,
    setSession: (session: AuthSessionState | null) => {
      if (session) TestBed.inject(AuthSessionStore).set(session);
      else TestBed.inject(AuthSessionStore).clear();
    },
    flush: async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      // Let the fire-and-forget lazy panel mount finish before the
      // test/Injector teardown so it cannot log NG0205.
      await new Promise((resolve) => setTimeout(resolve, 0));
      fixture.detectChanges();
    },
  };
}

describe('ShellLayout Phase 00 session source', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('keeps a Phase 00 ACTIVE owner on the console when the legacy user is null', async () => {
    const shell = setup({ session: ownerSession, legacyUser: signal(null) });

    await shell.flush();

    expect(shell.navigateByUrl).not.toHaveBeenCalled();
    expect(shell.router.url).toBe('/console/orders');
  });

  it('redirects a genuinely signed-out session once and does not loop', async () => {
    const shell = setup({ session: null, legacyUser: signal(null) });

    await shell.flush();

    expect(shell.navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');

    shell.router.url = '/auth/sign-in';
    await shell.flush();

    expect(shell.navigateByUrl).toHaveBeenCalledTimes(1);
  });

  it('keeps the legacy console working without a Phase 00 session', async () => {
    const shell = setup({
      session: null,
      legacyUser: signal(legacyUser),
    });

    await shell.flush();

    expect(shell.navigateByUrl).not.toHaveBeenCalled();
    expect(shell.router.url).toBe('/console/orders');
  });

  it('does not redirect a LOCKED Phase 00 session (lock overlay owns the terminal)', async () => {
    const shell = setup({ session: lockedSession, legacyUser: signal(null) });

    await shell.flush();

    expect(shell.navigateByUrl).not.toHaveBeenCalled();
    expect(shell.router.url).toBe('/console/orders');
  });

  it('routes a manual lock for an ACTIVE Phase 00 session through the idle scheduler', async () => {
    const shell = setup({ session: ownerSession, legacyUser: signal(null) });
    await shell.flush();

    (shell.fixture.componentInstance as unknown as { lockScreen(): void }).lockScreen();
    await shell.flush();

    expect(shell.idleScheduler.lockNow).toHaveBeenCalledTimes(1);
    expect(shell.navigateByUrl).not.toHaveBeenCalledWith('/signin:lock');
  });

  it('redirects an EXPIRED Phase 00 session to sign-in', async () => {
    const shell = setup({ session: expiredSession, legacyUser: signal(null) });

    await shell.flush();

    expect(shell.navigateByUrl).toHaveBeenCalledWith('/auth/sign-in');
  });
});