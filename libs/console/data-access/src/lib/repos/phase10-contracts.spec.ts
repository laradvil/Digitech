import { TestBed } from '@angular/core/testing';
import {
  AccessAuditQuerySchema,
  DEFAULT_WORKSPACE_ID,
  RecordAccessAuditInputSchema,
  UserListQuerySchema,
  UserPreferencesPatchSchema,
} from '@lib/shared-domain';
import { afterEach, describe, expect, it } from 'vitest';

import { provideConsoleData } from '../data.config';
import { AuthRepo } from './auth.repo';

describe('Phase 10C identity and access repository contracts', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('validates user, audit, and preference query/patch schemas', () => {
    expect(
      UserListQuerySchema.safeParse({
        workspaceId: DEFAULT_WORKSPACE_ID,
        status: 'PENDING_ACTIVATION',
        search: 'rookie',
      }).success,
    ).toBe(true);

    expect(
      RecordAccessAuditInputSchema.safeParse({
        workspaceId: DEFAULT_WORKSPACE_ID,
        actorId: 'u-owner-1',
        action: 'USER_CREATED',
        targetType: 'USER',
        targetId: 'u-cashier-pending',
        summary: 'Created pending cashier.',
      }).success,
    ).toBe(true);

    expect(
      AccessAuditQuerySchema.safeParse({
        workspaceId: DEFAULT_WORKSPACE_ID,
        action: 'USER_CREATED',
      }).success,
    ).toBe(true);

    expect(UserPreferencesPatchSchema.safeParse({}).success).toBe(false);
    expect(
      UserPreferencesPatchSchema.safeParse({
        general: { inactivityTimeoutMinutes: 30 },
      }).success,
    ).toBe(true);
  });

  it('resolves activeWorkspaceId for global ADMIN and workspace-owned users and invalidates non-active sessions', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          latencyMs: 0,
          initialUserId: 'u-admin',
        }),
      ],
    });
    const auth = TestBed.inject(AuthRepo);

    expect(auth.activeWorkspaceId()).toBe(DEFAULT_WORKSPACE_ID);
    const startRev = auth.sessionRevision();

    await auth.signIn('u-cashier-1');
    expect(auth.activeWorkspaceId()).toBe(DEFAULT_WORKSPACE_ID);
    expect(auth.sessionRevision()).toBeGreaterThan(startRev);

    await auth.signIn('u-cashier-suspended');
    const revalidated = await auth.revalidateSession();
    expect(revalidated).toBeNull();
    expect(auth.currentUser()).toBeNull();
    expect(auth.activeWorkspaceId()).toBeNull();
  });
});
