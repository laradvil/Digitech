import type { UserRole } from '@lib/shared-domain';

export const CONSOLE_CAPABILITIES = [
  'orders.read',
  'orders.write',
  'orders.filter.any-date',
  'catalog.manage',
  'images.manage',
  'settings.access',
] as const;

export type ConsoleCapability = (typeof CONSOLE_CAPABILITIES)[number];

const ROLE_CAPABILITIES: Readonly<
  Record<UserRole, readonly ConsoleCapability[]>
> = {
  CASHIER: ['orders.read', 'orders.write', 'settings.access'],
  OWNER: [
    'orders.read',
    'orders.filter.any-date',
    'catalog.manage',
    'images.manage',
    'settings.access',
  ],
  ADMIN: ['catalog.manage', 'images.manage', 'settings.access'],
};

export function hasCapability(
  role: UserRole | null | undefined,
  capability: ConsoleCapability,
): boolean {
  return role !== null && role !== undefined
    ? ROLE_CAPABILITIES[role].includes(capability)
    : false;
}
