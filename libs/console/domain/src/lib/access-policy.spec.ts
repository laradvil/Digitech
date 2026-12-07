import { describe, expect, it } from 'vitest';

import { hasCapability } from './access-policy';

describe('console access policy', () => {
  it('grants cashiers order read/write but limits date filters to Today', () => {
    expect(hasCapability('CASHIER', 'orders.read')).toBe(true);
    expect(hasCapability('CASHIER', 'orders.write')).toBe(true);
    expect(hasCapability('CASHIER', 'orders.filter.any-date')).toBe(false);
  });

  it('grants owners read and all-date filtering without order writes', () => {
    expect(hasCapability('OWNER', 'orders.read')).toBe(true);
    expect(hasCapability('OWNER', 'orders.filter.any-date')).toBe(true);
    expect(hasCapability('OWNER', 'orders.write')).toBe(false);
  });

  it('grants admins read-only order access with all-date filtering', () => {
    expect(hasCapability('ADMIN', 'orders.read')).toBe(true);
    expect(hasCapability('ADMIN', 'orders.filter.any-date')).toBe(true);
    expect(hasCapability('ADMIN', 'orders.write')).toBe(false);
  });

  it('keeps management capabilities unavailable to cashiers', () => {
    expect(hasCapability('CASHIER', 'catalog.manage')).toBe(false);
    expect(hasCapability('CASHIER', 'images.manage')).toBe(false);
    expect(hasCapability('CASHIER', 'images.read')).toBe(true);
  });

  it('grants Settings to every role and management to admins and owners', () => {
    for (const role of ['CASHIER', 'ADMIN', 'OWNER'] as const) {
      expect(hasCapability(role, 'settings.access')).toBe(true);
    }
    for (const role of ['ADMIN', 'OWNER'] as const) {
      expect(hasCapability(role, 'catalog.manage')).toBe(true);
      expect(hasCapability(role, 'images.manage')).toBe(true);
    }
  });

  it('denies access when there is no authenticated role', () => {
    expect(hasCapability(null, 'orders.read')).toBe(false);
  });
});
