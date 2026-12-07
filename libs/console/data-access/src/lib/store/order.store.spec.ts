import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { AuthRepo } from '../repos/auth.repo';
import { OrderRepo } from '../repos/order.repo';
import { OrderStore } from './order.store';

describe('OrderStore authentication state', () => {
  it('pauses protected queries while signed out and exposes safe stats', async () => {
    const currentUser = signal(null);
    const repo = {
      list: vi.fn(),
      stats: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        OrderStore,
        { provide: AuthRepo, useValue: { currentUser } },
        { provide: OrderRepo, useValue: repo },
      ],
    });

    const store = TestBed.inject(OrderStore);
    await TestBed.whenStable();

    expect(repo.list).not.toHaveBeenCalled();
    expect(repo.stats).not.toHaveBeenCalled();
    expect(store.stats()).toEqual({
      active: 0,
      completed: 0,
      canceled: 0,
      totalVolume: 0,
    });
  });
});
