import { TestBed } from '@angular/core/testing';
import { ApplicationRef, signal } from '@angular/core';
import { OrderStore } from './order.store';
import { OrderRepo } from '../repos/order.repo';
import { AuthRepo } from '../repos/auth.repo';
import { AuthSessionStore } from './auth-session.store';
import type {
  AuthSessionState,
  OrderStats,
  User,
} from '@console/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const actor = {
  scope: 'WORKSPACE',
  userId: 'user-1',
  email: 'cashier@example.com',
  workspaceId: 'ws-default',
  workspaceRole: 'CASHIER',
} as const;

const lockedSession: AuthSessionState = {
  status: 'LOCKED',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(Date.now() - 60_000).toISOString(),
  expiresAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date(Date.now() - 60_000).toISOString(),
  lockedAt: new Date().toISOString(),
};

const activeSession: AuthSessionState = {
  status: 'ACTIVE',
  id: 'phase00-session-1',
  actor,
  activeWorkspaceId: 'ws-default',
  authenticatedAt: new Date(Date.now() - 60_000).toISOString(),
  expiresAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
  lastActivityAt: new Date().toISOString(),
};

function setup() {
  const list = vi.fn().mockResolvedValue({ items: [], total: 0 });
  const stats = vi.fn().mockResolvedValue({
    active: 0,
    completed: 0,
    canceled: 0,
    totalVolume: 0,
  } as OrderStats);
  const user = { id: 'user-1', email: 'cashier@example.com' } as unknown as User;

  TestBed.configureTestingModule({
    providers: [
      OrderStore,
      { provide: OrderRepo, useValue: { list, stats } as unknown as OrderRepo },
      {
        provide: AuthRepo,
        useValue: {
          currentUser: signal(user),
          requiresReauthentication: signal(false),
        } as unknown as AuthRepo,
      },
      AuthSessionStore,
    ],
  });

  return {
    orders: TestBed.inject(OrderStore),
    session: TestBed.inject(AuthSessionStore),
    list,
    stats,
  };
}

describe('OrderStore background refresh pause', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('pauses order loading and stats while locked, and resumes on unlock', async () => {
    const { orders, session, list, stats } = setup();

    session.set(lockedSession);
    await TestBed.inject(ApplicationRef).whenStable();
    expect(list).not.toHaveBeenCalled();
    expect(stats).not.toHaveBeenCalled();

    session.set(activeSession);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await TestBed.inject(ApplicationRef).whenStable();
    expect(list).toHaveBeenCalledTimes(1);
    expect(stats).toHaveBeenCalledTimes(1);

    session.set(lockedSession);
    await TestBed.inject(ApplicationRef).whenStable();
    const callsWhenLocked = list.mock.calls.length;
    const statsCallsWhenLocked = stats.mock.calls.length;

    await new Promise((resolve) => setTimeout(resolve, 300));
    await TestBed.inject(ApplicationRef).whenStable();

    expect(list.mock.calls.length).toBe(callsWhenLocked);
    expect(stats.mock.calls.length).toBe(statsCallsWhenLocked);
    expect(orders.items()).toEqual([]);
  });
});