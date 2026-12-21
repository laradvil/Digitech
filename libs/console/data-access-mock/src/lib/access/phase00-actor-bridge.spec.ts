import { TestBed } from '@angular/core/testing';
import {
  RoleAccessService,
  AuthSessionStore,
} from '@console/data-access';
import {
  DEFAULT_WORKSPACE_ID,
  type ActiveSessionState,
  type AuthSessionState,
} from '@console/domain';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOCK_DATABASE } from '../mock-database';
import { provideConsoleDataAccessMock } from '../mock-data.config';
import {
  MOCK_PHASE00_ADMIN_CREDENTIAL,
  MOCK_PHASE00_CASHIER_CREDENTIAL,
  MOCK_PHASE00_OWNER_CREDENTIAL,
} from '../seeds/phase00-auth';

const NOW = '2026-12-20T00:00:00.000Z';

function workspaceSession(input: {
  userId: string;
  email: string;
  role: 'OWNER' | 'CASHIER';
}): ActiveSessionState {
  return {
    status: 'ACTIVE',
    id: `phase00-session-${input.userId}`,
    actor: {
      scope: 'WORKSPACE',
      userId: input.userId,
      email: input.email,
      workspaceId: DEFAULT_WORKSPACE_ID,
      workspaceRole: input.role,
    },
    activeWorkspaceId: DEFAULT_WORKSPACE_ID,
    authenticatedAt: NOW,
    expiresAt: '2026-12-20T12:00:00.000Z',
    lastActivityAt: NOW,
  };
}

function globalAdminSession(): ActiveSessionState {
  return {
    status: 'ACTIVE',
    id: 'phase00-session-admin',
    actor: {
      scope: 'GLOBAL',
      userId: MOCK_PHASE00_ADMIN_CREDENTIAL.userId,
      email: MOCK_PHASE00_ADMIN_CREDENTIAL.email,
      platformRole: 'ADMIN',
    },
    activeWorkspaceId: DEFAULT_WORKSPACE_ID,
    authenticatedAt: NOW,
    expiresAt: '2026-12-20T12:00:00.000Z',
    lastActivityAt: NOW,
  };
}

function setup(session: AuthSessionState | null): {
  access: RoleAccessService;
  store: AuthSessionStore;
} {
  TestBed.configureTestingModule({
    providers: [provideConsoleDataAccessMock({ latencyMs: 0 }), AuthSessionStore],
  });
  const store = TestBed.inject(AuthSessionStore);
  if (session) store.set(session);
  else store.clear();
  return { access: TestBed.inject(RoleAccessService), store };
}

describe('Phase 00 actor/access bridge (real seeded identities)', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  it('resolves OWNER permissions for the real seeded OWNER actor', () => {
    const { access } = setup(
      workspaceSession({
        userId: MOCK_PHASE00_OWNER_CREDENTIAL.userId,
        email: MOCK_PHASE00_OWNER_CREDENTIAL.email,
        role: 'OWNER',
      }),
    );

    expect(access.role()).toBe('OWNER');
    expect(access.activeWorkspaceId()).toBe(DEFAULT_WORKSPACE_ID);
    const permissions = access.permissions();
    expect(permissions.size).toBeGreaterThan(0);
    expect([...permissions]).toContain('orders:read');
    // OWNER-only grant (not held by CASHIER): proves the role, not just any grant.
    expect([...permissions]).toContain('users:manage');
    expect(access.landingRoute()).not.toBe('/console/no-destination');
  });

  it('resolves limited CASHIER permissions for the real seeded CASHIER actor', () => {
    const { access } = setup(
      workspaceSession({
        userId: MOCK_PHASE00_CASHIER_CREDENTIAL.userId,
        email: MOCK_PHASE00_CASHIER_CREDENTIAL.email,
        role: 'CASHIER',
      }),
    );

    expect(access.role()).toBe('CASHIER');
    const permissions = access.permissions();
    expect([...permissions]).toContain('orders:read');
    expect([...permissions]).not.toContain('users:manage');
    expect([...permissions]).not.toContain('catalog:manage');
  });

  it('resolves global ADMIN permissions and the selected workspace', () => {
    const { access } = setup(globalAdminSession());

    expect(access.role()).toBe('ADMIN');
    expect(access.activeWorkspaceId()).toBe(DEFAULT_WORKSPACE_ID);
    const permissions = access.permissions();
    // ADMIN-only grant (not held by OWNER).
    expect([...permissions]).toContain('translations:manage');
  });

  it('bridges each Phase 00 identity once (no duplicated store users)', () => {
    setup(
      workspaceSession({
        userId: MOCK_PHASE00_OWNER_CREDENTIAL.userId,
        email: MOCK_PHASE00_OWNER_CREDENTIAL.email,
        role: 'OWNER',
      }),
    );
    const database = TestBed.inject(MOCK_DATABASE);
    const ownerUsers = database.users.filter(
      (user) => user.id === MOCK_PHASE00_OWNER_CREDENTIAL.userId,
    );
    expect(ownerUsers).toHaveLength(1);
    expect(ownerUsers[0]?.email).toBe(MOCK_PHASE00_OWNER_CREDENTIAL.email);
  });

  it('grants nothing for an expired Phase 00 session', () => {
    const { access } = setup({
      status: 'EXPIRED',
      id: 'phase00-session-1',
      userId: MOCK_PHASE00_OWNER_CREDENTIAL.userId,
      email: MOCK_PHASE00_OWNER_CREDENTIAL.email,
      authenticatedAt: NOW,
      expiresAt: '2026-12-20T12:00:00.000Z',
    });

    expect(access.role()).toBeNull();
    expect(access.permissions().size).toBe(0);
  });
});
