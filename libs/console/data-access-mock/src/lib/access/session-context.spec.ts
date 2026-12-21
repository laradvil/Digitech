import { TestBed } from '@angular/core/testing';
import {
  activeSessionToUser,
  AuthSessionStore,
  RoleAccessService,
} from '@console/data-access';
import { MOCK_DATABASE } from '../mock-database';
import { provideConsoleDataAccessMock } from '../mock-data.config';
import { DEFAULT_WORKSPACE_ID } from '@console/domain';
import { beforeEach, describe, expect, it } from 'vitest';

const NOW = '2026-12-20T00:00:00.000Z';

const ownerActor = {
  scope: 'WORKSPACE',
  userId: 'u-owner-1',
  email: 'watchmankeeper.6767@gmail.com',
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
} as const;

describe('Phase 00 session context', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
  });

  it('maps the session identity to the actor id, not the opaque session id', () => {
    expect(activeSessionToUser(ownerSession).id).toBe('u-owner-1');
  });

  it('resolves a workspace owner through the real access evaluator', () => {
    TestBed.configureTestingModule({
      providers: [provideConsoleDataAccessMock({ latencyMs: 0 }), AuthSessionStore],
    });

    const database = TestBed.inject(MOCK_DATABASE);
    expect(database.users.map((user) => user.id)).toContain('u-owner-1');

    TestBed.inject(AuthSessionStore).set(ownerSession);

    const access = TestBed.inject(RoleAccessService);
    expect(access.role()).toBe('OWNER');
    expect(access.activeWorkspaceId()).toBe(DEFAULT_WORKSPACE_ID);
    expect([...access.permissions()]).toContain('orders:read');
  });
});