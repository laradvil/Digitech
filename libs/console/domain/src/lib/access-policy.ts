import type { AccessPermission, UserRole } from '@lib/shared-domain';

export const CONSOLE_CAPABILITIES = [
  'orders.read',
  'orders.write',
  'orders.filter.any-date',
  'images.read',
  'catalog.manage',
  'images.manage',
  'settings.access',
] as const;

export type ConsoleCapability = (typeof CONSOLE_CAPABILITIES)[number];

/** Explicit Phase 10B migration map from legacy static capabilities to closed (resource, action) keys. */
export const CAPABILITY_TO_ACCESS_PERMISSION: Readonly<
  Record<ConsoleCapability, AccessPermission>
> = {
  'orders.read': 'orders:read',
  'orders.write': 'orders:write',
  'orders.filter.any-date': 'orders:filter-any-date',
  'images.read': 'images:read',
  'catalog.manage': 'catalog:manage',
  'images.manage': 'images:manage',
  'settings.access': 'settings:access',
};

/** New Phase 10 permissions added beyond the Phase 5 static capability baseline. */
export const PHASE_10_ADDED_PERMISSIONS: readonly AccessPermission[] = [
  'users:manage',
  'access:manage',
  'translations:manage',
  'widgets:active-orders:read',
  'widgets:shift-summary:read',
];

const ROLE_CAPABILITIES: Readonly<
  Record<UserRole, readonly ConsoleCapability[]>
> = {
  CASHIER: ['orders.read', 'orders.write', 'images.read', 'settings.access'],
  OWNER: [
    'orders.read',
    'orders.filter.any-date',
    'images.read',
    'catalog.manage',
    'images.manage',
    'settings.access',
  ],
  ADMIN: [
    'orders.read',
    'orders.filter.any-date',
    'images.read',
    'catalog.manage',
    'images.manage',
    'settings.access',
  ],
};

export function hasCapability(
  role: UserRole | null | undefined,
  capability: ConsoleCapability,
): boolean {
  return role !== null && role !== undefined
    ? ROLE_CAPABILITIES[role].includes(capability)
    : false;
}
