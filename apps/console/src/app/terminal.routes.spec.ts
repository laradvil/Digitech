import {
  createEnvironmentInjector,
  EnvironmentInjector,
  signal,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import {
  AuthRepo,
  ImagePresetsStore,
  OrderStore,
  ProductCategoriesStore,
  ProductStore,
  roleGuard,
} from '@lib/console-data-access';
import type { User } from '@lib/shared-domain';
import { describe, expect, it } from 'vitest';

import { terminalRoutes } from './terminal.routes';

describe('terminal route providers', () => {
  it('creates console stores in the route environment', () => {
    const injector = createEnvironmentInjector(
      terminalRoutes[0].providers ?? [],
      TestBed.inject(EnvironmentInjector),
    );

    try {
      expect(injector.get(ProductCategoriesStore)).toBeInstanceOf(
        ProductCategoriesStore,
      );
      expect(injector.get(ProductStore)).toBeInstanceOf(ProductStore);
      expect(injector.get(ImagePresetsStore)).toBeInstanceOf(ImagePresetsStore);
      expect(injector.get(OrderStore)).toBeInstanceOf(OrderStore);
    } finally {
      injector.destroy();
    }
  });
});

describe('roleGuard', () => {
  function runGuard(role: User['role'] | null, allowed: User['role'][]): boolean {
    const user: User | null = role
      ? {
          id: `u-${role.toLowerCase()}`,
          handle: role.toLowerCase(),
          role,
          avatarUrl: null,
          bio: null,
          createdAt: '2026-01-01T00:00:00Z',
        }
      : null;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthRepo,
          useValue: {
            currentUser: signal(user),
            signIn: async () => undefined,
            signOut: async () => undefined,
          },
        },
      ],
    });

    const guard = roleGuard(allowed);
    return TestBed.runInInjectionContext(() =>
      guard(
        {} as Parameters<typeof guard>[0],
        {} as Parameters<typeof guard>[1],
      ),
    ) as boolean;
  }

  it('allows cashiers into cashier-only routes', () => {
    expect(runGuard('CASHIER', ['CASHIER'])).toBe(true);
  });

  it('blocks cashiers from management routes', () => {
    expect(runGuard('CASHIER', ['ADMIN', 'OWNER'])).not.toBe(true);
  });

  it('allows admins and owners into management routes', () => {
    expect(runGuard('ADMIN', ['ADMIN', 'OWNER'])).toBe(true);
    expect(runGuard('OWNER', ['ADMIN', 'OWNER'])).toBe(true);
  });

  it('blocks guest users', () => {
    expect(runGuard(null, ['CASHIER'])).toBe(false);
  });
});
