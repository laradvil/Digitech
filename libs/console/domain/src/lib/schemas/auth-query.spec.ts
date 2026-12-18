import { describe, expect, it } from 'vitest';

import { authorizeAuthTenantQuery } from '../auth-authorization';
import {
  ActorRefSchema,
  type ActorContext,
  type ActorRef,
} from './auth-identity';
import {
  AuthAuditQuerySchema,
  AuthInvitationQuerySchema,
  AuthQueryCursorSchema,
  AuthQueryLimitSchema,
  WorkspaceMembershipPageSchema,
  WorkspaceMembershipQuerySchema,
} from './auth-query';

const workspaceActor = (
  workspaceId = 'ws-1',
  workspaceRole: 'OWNER' | 'CASHIER' = 'OWNER',
): ActorRef =>
  ActorRefSchema.parse({
    scope: 'WORKSPACE',
    userId: 'user-1',
    email: 'user@example.com',
    workspaceId,
    workspaceRole,
  });

const globalActor = (): ActorRef =>
  ActorRefSchema.parse({
    scope: 'GLOBAL',
    userId: 'admin-1',
    email: 'admin@example.com',
    platformRole: 'ADMIN',
  });

const actorContext = (
  actor: ActorRef,
  activeWorkspaceId: string | null = 'ws-1',
): ActorContext => ({ actor, activeWorkspaceId });

const expectForbidden = (
  decision: ReturnType<typeof authorizeAuthTenantQuery>,
): void => {
  expect(decision).toEqual(
    expect.objectContaining({ allowed: false, code: 'FORBIDDEN' }),
  );
};

describe('bounded query parameters', () => {
  it('bounds page limits to 1-100 with a default of 50', () => {
    expect(AuthQueryLimitSchema.parse(1)).toBe(1);
    expect(AuthQueryLimitSchema.parse(100)).toBe(100);
    expect(AuthQueryLimitSchema.parse(undefined)).toBe(50);
    expect(AuthQueryLimitSchema.safeParse(0).success).toBe(false);
    expect(AuthQueryLimitSchema.safeParse(101).success).toBe(false);
  });

  it('bounds cursors to 1-512 characters after trimming', () => {
    expect(AuthQueryCursorSchema.parse('  cursor-1  ')).toBe('cursor-1');
    expect(AuthQueryCursorSchema.safeParse('').success).toBe(false);
    expect(AuthQueryCursorSchema.safeParse('x'.repeat(513)).success).toBe(
      false,
    );
    expect(AuthQueryCursorSchema.safeParse('x'.repeat(512)).success).toBe(true);
  });
});

describe('tenant-scoped query schemas', () => {
  it('requires the workspaceId key on membership queries', () => {
    expect(
      WorkspaceMembershipQuerySchema.safeParse({ limit: 10 }).success,
    ).toBe(false);
    expect(
      WorkspaceMembershipQuerySchema.safeParse({
        workspaceId: null,
        limit: 10,
      }).success,
    ).toBe(true);
    expect(
      WorkspaceMembershipQuerySchema.safeParse({
        workspaceId: 'ws-1',
        status: 'ACTIVE',
        role: 'OWNER',
        userId: 'user-2',
        limit: 25,
      }).success,
    ).toBe(true);
    expect(
      WorkspaceMembershipQuerySchema.safeParse({
        workspaceId: 'ws-1',
        unexpected: true,
      }).success,
    ).toBe(false);
  });

  it('requires the workspaceId key on invitation queries', () => {
    expect(AuthInvitationQuerySchema.safeParse({ limit: 10 }).success).toBe(
      false,
    );
    expect(
      AuthInvitationQuerySchema.safeParse({
        workspaceId: 'ws-1',
        status: 'PENDING',
        purpose: 'WORKSPACE_MEMBER',
        invitedRole: 'CASHIER',
        email: 'invited@example.com',
        limit: 25,
      }).success,
    ).toBe(true);
    expect(
      AuthInvitationQuerySchema.safeParse({
        workspaceId: 'ws-1',
        unexpected: true,
      }).success,
    ).toBe(false);
  });

  it('requires the workspaceId key and a valid range on audit queries', () => {
    expect(AuthAuditQuerySchema.safeParse({ limit: 10 }).success).toBe(false);
    expect(
      AuthAuditQuerySchema.safeParse({
        workspaceId: 'ws-1',
        fromTimestamp: '2026-01-02T00:00:00+00:00',
        toTimestamp: '2026-01-01T00:00:00+00:00',
        limit: 25,
      }).success,
    ).toBe(false);
    expect(
      AuthAuditQuerySchema.safeParse({
        workspaceId: 'ws-1',
        fromTimestamp: '2026-01-01T00:00:00+00:00',
        toTimestamp: '2026-01-01T00:00:00+00:00',
        limit: 25,
      }).success,
    ).toBe(true);
    expect(
      AuthAuditQuerySchema.safeParse({
        workspaceId: null,
        operation: 'SESSION_REVOKED',
        targetType: 'SESSION',
        targetId: 'session-1',
        actorUserId: 'user-1',
        limit: 25,
      }).success,
    ).toBe(true);
  });

  it('builds bounded cursor pages', () => {
    expect(
      WorkspaceMembershipPageSchema.parse({
        items: [],
        nextCursor: null,
        limit: 50,
      }),
    ).toEqual({ items: [], nextCursor: null, limit: 50 });
    expect(
      WorkspaceMembershipPageSchema.parse({ items: [], nextCursor: null }),
    ).toEqual({ items: [], nextCursor: null, limit: 50 });
    expect(
      WorkspaceMembershipPageSchema.safeParse({
        items: [],
        nextCursor: null,
        limit: 50,
        unexpected: true,
      }).success,
    ).toBe(false);
  });
});

describe('authorizeAuthTenantQuery', () => {
  it('allows platform ADMIN global and workspace scopes without read audit', () => {
    expect(authorizeAuthTenantQuery(actorContext(globalActor()), null)).toEqual(
      { allowed: true, auditRequired: false },
    );
    expect(
      authorizeAuthTenantQuery(actorContext(globalActor()), 'ws-1'),
    ).toEqual({ allowed: true, auditRequired: false });
  });

  it('allows a workspace actor only for its own workspace', () => {
    expect(
      authorizeAuthTenantQuery(actorContext(workspaceActor('ws-1')), 'ws-1'),
    ).toEqual({ allowed: true, auditRequired: false });
    expect(
      authorizeAuthTenantQuery(
        actorContext(workspaceActor('ws-1', 'CASHIER')),
        'ws-1',
      ),
    ).toEqual({ allowed: true, auditRequired: false });
  });

  it('denies workspace actors a global or foreign scope', () => {
    expectForbidden(
      authorizeAuthTenantQuery(actorContext(workspaceActor('ws-1')), null),
    );
    expectForbidden(
      authorizeAuthTenantQuery(actorContext(workspaceActor('ws-1')), 'ws-2'),
    );
  });
});
