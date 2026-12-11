import {
  ACCESS_PERMISSIONS,
  type AccessPermission,
} from '@lib/console-domain';

export interface PermissionOption {
  readonly permission: AccessPermission;
  readonly labelKey: string;
}

export const ACCESS_PERMISSION_OPTIONS: readonly PermissionOption[] =
  ACCESS_PERMISSIONS.map((permission) => ({
    permission,
    labelKey: `accessAdmin.permissions.${permission.replaceAll(':', '_')}`,
  }));
