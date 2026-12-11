import { type AccessPermission } from './schemas/access-control';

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

/** Explicit Phase 10 migration map from legacy static capabilities to closed (resource, action) keys. */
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

export type ConsolePermissionInput = AccessPermission | ConsoleCapability;

export function toAccessPermission(
  permission: ConsolePermissionInput,
): AccessPermission {
  if (permission in CAPABILITY_TO_ACCESS_PERMISSION) {
    return CAPABILITY_TO_ACCESS_PERMISSION[permission as ConsoleCapability];
  }
  return permission as AccessPermission;
}
