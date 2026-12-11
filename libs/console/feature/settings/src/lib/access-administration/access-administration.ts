import {
  Component,
  computed,
  inject,
  OnInit,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LocalizationService, NotificationService } from '@lib/console-core';
import {
  AccessAuditRepo,
  AccessControlRepo,
  AuthRepo,
  RoleAccessService,
} from '@lib/console-data-access';
import { SimpleTabs, type TabOptions } from '@lib/console-ui-simple-tabs';
import {
  ConfirmationDialog,
  type ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import {
  ACCESS_PERMISSION_SPECS,
  ACCESS_PERMISSIONS,
  type AccessAuditEvent,
  type AccessGrant,
  type AccessPermission,
  type AccessRole,
  DEFAULT_WORKSPACE_ID,
  type Id,
} from '@lib/console-domain';
import {
  EmptyState,
  LoadingState,
  PosCyberSurfaceDirective,
  StatusBadge,
} from '@lib/shared-ui-common';
import { firstValueFrom } from 'rxjs';

import { ACCESS_PERMISSION_OPTIONS } from './access-permissions';
import {
  AccessRoleEditor,
  type AccessRoleEditorData,
  type AccessRoleEditorResult,
} from './access-role-editor';

@Component({
  selector: 'pos-console-settings-access-administration',
  templateUrl: './access-administration.html',
  providers: [provideTranslocoScope('access-admin')],
  imports: [
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatIcon,
    MatProgressSpinner,
    PosCyberSurfaceDirective,
    SimpleTabs,
    StatusBadge,
    TranslocoDirective,
  ],
})
export class AccessAdministration implements OnInit {
  private readonly auth = inject(AuthRepo);
  private readonly access = inject(RoleAccessService);
  private readonly accessRepo = inject(AccessControlRepo);
  private readonly auditRepo = inject(AccessAuditRepo);
  private readonly dialog = inject(MatDialog);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly notify = inject(NotificationService);
  protected readonly i18n = inject(LocalizationService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly roles = signal<readonly AccessRole[]>([]);
  protected readonly grantsByRoleId = signal<
    ReadonlyMap<Id, readonly AccessGrant[]>
  >(new Map());
  protected readonly auditEvents = signal<readonly AccessAuditEvent[]>([]);
  protected readonly selectedRoleId = signal<Id | null>(null);

  protected readonly workspaceId = computed(
    () => this.auth.activeWorkspaceId() ?? DEFAULT_WORKSPACE_ID,
  );
  protected readonly selectedRole = computed(
    () =>
      this.roles().find((role) => role.id === this.selectedRoleId()) ?? null,
  );
  protected readonly selectedRoleTab = computed<Id>(
    () => this.selectedRoleId() ?? this.roles()[0]?.id ?? '',
  );
  protected readonly roleTabs = computed<TabOptions<Id>>(() => {
    this.i18n.language();
    return this.roles().map((role) => ({
      label: role.builtInRole
        ? this.i18n.t(`accessAdmin.roleLabels.${role.builtInRole}`)
        : role.name,
      icon:
        role.builtInRole === 'CASHIER'
          ? 'point_of_sale'
          : role.builtInRole === 'OWNER'
            ? 'store'
            : role.builtInRole === 'ADMIN'
              ? 'admin_panel_settings'
              : 'shield_person',
      value: role.id,
    }));
  });
  protected readonly selectedPermissions = computed(() => {
    const roleId = this.selectedRoleId();
    if (!roleId) return [];
    return (this.grantsByRoleId().get(roleId) ?? []).map(
      (grant) => grant.permission,
    );
  });
  protected readonly permissionOptions = ACCESS_PERMISSION_OPTIONS;
  protected readonly allowedPermissions = computed(() =>
    ACCESS_PERMISSIONS.filter((permission) => this.access.can(permission)),
  );
  protected readonly recentAuditEvents = computed(() =>
    [...this.auditEvents()]
      .sort((left, right) => right.timestamp.localeCompare(left.timestamp))
      .slice(0, 12),
  );

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    const workspaceId = this.workspaceId();

    try {
      const [roles, auditEvents] = await Promise.all([
        this.accessRepo.listRoles(workspaceId),
        this.auditRepo.list({ workspaceId }),
      ]);
      const grantEntries = await Promise.all(
        roles.map(
          async (role) =>
            [
              role.id,
              await this.accessRepo.listGrantsForRole(role.id),
            ] as const,
        ),
      );
      const sortedRoles = [...roles].sort((left, right) => {
        if (left.builtInRole && !right.builtInRole) return -1;
        if (!left.builtInRole && right.builtInRole) return 1;
        if (left.archivedAt && !right.archivedAt) return 1;
        if (!left.archivedAt && right.archivedAt) return -1;
        return left.name.localeCompare(right.name);
      });

      this.roles.set(sortedRoles);
      this.grantsByRoleId.set(new Map(grantEntries));
      this.auditEvents.set(auditEvents);
      if (!sortedRoles.some((role) => role.id === this.selectedRoleId())) {
        this.selectedRoleId.set(sortedRoles[0]?.id ?? null);
      }
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : this.i18n.t('accessAdmin.loadFailed'),
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected selectRoleById(roleId: Id): void {
    this.selectedRoleId.set(roleId);
  }

  protected permissionLabelKey(permission: AccessPermission): string {
    return `accessAdmin.permissions.${permission.replaceAll(':', '_')}`;
  }

  protected permissionSpec(permission: AccessPermission) {
    return ACCESS_PERMISSION_SPECS[permission];
  }

  protected isGlobalRole(role: AccessRole): boolean {
    return role.workspaceId === null;
  }

  protected async createRole(): Promise<void> {
    const result = await this.editRole();
    if (!result) return;

    this.saving.set(true);
    try {
      const created = await this.accessRepo.createCustomRole({
        workspaceId: this.workspaceId(),
        name: result.name,
        description: result.description,
        permissions: [...result.permissions],
      });
      this.selectedRoleId.set(created.id);
      this.notify.success(this.i18n.t('accessAdmin.roleCreated'));
      await this.load();
      this.selectedRoleId.set(created.id);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected async editSelectedRole(): Promise<void> {
    const role = this.selectedRole();
    if (!role || role.builtInRole !== null || role.archivedAt !== null) return;
    const currentPermissions = this.selectedPermissions();
    const available = new Set(this.allowedPermissions());
    const result = await this.editRole({
      role,
      permissions: currentPermissions.filter((permission) =>
        available.has(permission),
      ),
    });
    if (!result) return;

    this.saving.set(true);
    try {
      await this.accessRepo.updateRoleGrants(role.id, {
        permissions: [...result.permissions],
      });
      await this.accessRepo.updateCustomRole(role.id, {
        name: result.name,
        description: result.description,
      });
      this.notify.success(this.i18n.t('accessAdmin.roleUpdated'));
      await this.load();
      this.selectedRoleId.set(role.id);
    } catch (error) {
      await this.load();
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected async archiveSelectedRole(): Promise<void> {
    const role = this.selectedRole();
    if (!role || role.builtInRole !== null || role.archivedAt !== null) return;
    const confirmed = await this.confirmArchive(role);
    if (!confirmed) return;

    this.saving.set(true);
    try {
      await this.accessRepo.archiveCustomRole(role.id);
      this.notify.success(this.i18n.t('accessAdmin.roleArchived'));
      await this.load();
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected formatTimestamp(timestamp: string): string {
    return this.i18n.formatDate(timestamp, 'medium');
  }

  private async editRole(
    data: Partial<AccessRoleEditorData> = {},
  ): Promise<AccessRoleEditorResult | undefined> {
    const dialogRef = this.dialog.open<
      AccessRoleEditor,
      AccessRoleEditorData,
      AccessRoleEditorResult
    >(AccessRoleEditor, {
      width: 'min(94vw, 42rem)',
      maxHeight: '90vh',
      viewContainerRef: this.viewContainerRef,
      data: {
        role: data.role,
        permissions: data.permissions ?? [],
        availablePermissions: this.allowedPermissions(),
      },
    });
    return firstValueFrom(dialogRef.afterClosed());
  }

  private async confirmArchive(role: AccessRole): Promise<boolean> {
    const data: ConfirmDialogData = {
      title: this.i18n.t('accessAdmin.archiveTitle'),
      subtitle: role.name,
      message: this.i18n.t('accessAdmin.archiveMessage'),
      confirmText: this.i18n.t('accessAdmin.archiveConfirm'),
      cancelText: this.i18n.t('accessAdmin.cancel'),
      icon: 'archive',
      tone: 'warning',
      telemetryCode: 'ACCESS.ROLE_ARCHIVE',
    };
    const dialogRef = this.dialog.open<
      ConfirmationDialog,
      ConfirmDialogData,
      boolean
    >(ConfirmationDialog, {
      width: 'min(92vw, 28rem)',
      viewContainerRef: this.viewContainerRef,
      data,
    });
    return Boolean(await firstValueFrom(dialogRef.afterClosed()));
  }
}
