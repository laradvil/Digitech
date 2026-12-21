import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { signal, ViewContainerRef } from '@angular/core';
import {
  AuthRepo,
  AuthSessionStore,
  RoleAccessService,
  UserPreferencesRepo,
} from '@console/data-access';
import {
  GlassViewService,
  LocalizationService,
  ThemeService,
} from '@console/core';
import { DEFAULT_WORKSPACE_ID, type ActiveSessionState } from '@console/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ShellLayoutTopbar } from './shell-layout-topbar';

const NOW = '2026-12-20T00:00:00.000Z';

const ownerSession = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor: {
    scope: 'WORKSPACE',
    userId: 'u-owner-1',
    email: 'owner@phase00.example.test',
    workspaceId: DEFAULT_WORKSPACE_ID,
    workspaceRole: 'OWNER',
  },
  activeWorkspaceId: DEFAULT_WORKSPACE_ID,
  authenticatedAt: NOW,
  expiresAt: '2026-12-20T12:00:00.000Z',
  lastActivityAt: NOW,
} as const satisfies ActiveSessionState;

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

function setup(options: {
  session: ActiveSessionState | null;
  legacyUser: ReturnType<typeof signal<typeof legacyUser | null>>;
}) {
  const authRepo = {
    currentUser: options.legacyUser,
    requiresReauthentication: signal(false),
    sessionRevision: signal(0),
  };
  const access = {
    can: vi.fn(() => false),
    role: vi.fn(() => 'OWNER' as const),
    permissions: vi.fn(() => new Set()),
    landingRoute: vi.fn(() => '/console'),
    activeWorkspaceId: vi.fn(() => DEFAULT_WORKSPACE_ID),
  };

  TestBed.configureTestingModule({
    providers: [
      AuthSessionStore,
      { provide: AuthRepo, useValue: authRepo },
      { provide: RoleAccessService, useValue: access },
      {
        provide: UserPreferencesRepo,
        useValue: { saveForCurrentUser: async () => undefined },
      },
      { provide: ThemeService, useValue: { toggle: noop, isDarkMode: () => false } },
      { provide: GlassViewService, useValue: { enabled: signal(true) } },
      {
        provide: LocalizationService,
        useValue: { language: signal('en'), catalogRevision: signal(0) },
      },
      { provide: MatDialog, useValue: { open: noop } },
      { provide: Router, useValue: { navigateByUrl: async () => true } },
      { provide: ViewContainerRef, useValue: {} },
    ],
  });

  TestBed.overrideComponent(ShellLayoutTopbar, {
    remove: { templateUrl: './shell-layout-topbar.html' },
    add: {
      template: `
        @if (displayUser(); as user) {
          <span class="p00-handle">{{ user.handle }}</span>
          <span class="p00-initials">{{ userInitials() }}</span>
        } @else {
          <span class="no-user">no-user</span>
        }
      `,
    },
  });

  const store = TestBed.inject(AuthSessionStore);
  if (options.session) store.set(options.session);
  else store.clear();

  const fixture = TestBed.createComponent(ShellLayoutTopbar);
  fixture.detectChanges();

  return {
    fixture,
    handle: () => fixture.nativeElement.querySelector('.p00-handle')?.textContent ?? null,
    initials: () =>
      fixture.nativeElement.querySelector('.p00-initials')?.textContent ?? null,
    noUser: () =>
      fixture.nativeElement.querySelector('.no-user') !== null,
  };
}

describe('ShellLayoutTopbar identity source', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  it('shows the Phase 00 owner identity when the legacy user is null', () => {
    const topbar = setup({ session: ownerSession, legacyUser: signal(null) });

    expect(topbar.handle()).toBe('owner@phase00.example.test');
    expect(topbar.initials()).toMatch(/^\S+$/);
    expect(topbar.noUser()).toBe(false);
  });

  it('falls back to the legacy identity when no Phase 00 session exists', () => {
    const topbar = setup({ session: null, legacyUser: signal(legacyUser) });

    expect(topbar.handle()).toBe('legacy');
    expect(topbar.initials()).toMatch(/^\S+$/);
    expect(topbar.noUser()).toBe(false);
  });
});