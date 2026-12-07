import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { provideConsoleData } from './data.config';
import { RoleAccessService } from './role-access.service';

describe('RoleAccessService providers', () => {
  it('resolves AuthRepo from the console data-provider injector', () => {
    TestBed.configureTestingModule({
      providers: [
        provideConsoleData({
          mode: 'mock',
          initialUserId: 'u-owner-1',
          persistUser: false,
        }),
      ],
    });

    const access = TestBed.inject(RoleAccessService);

    expect(access.can('orders.read')).toBe(true);
    expect(access.can('orders.filter.any-date')).toBe(true);
  });
});
