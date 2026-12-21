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
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
} from '@console/core';
import {
  AccessAuditRepo,
  AccessControlRepo,
  activeSessionToUser,
  AuthRepo,
  AuthSessionStore,
  RoleAccessService,
  UserManagementRepo,
} from '@console/data-access';
import { canActorAssignRole } from '@console/domain';
import {
  type AccessAuditEvent,
  type AccessPermission,
  type AccessRole,
  DEFAULT_WORKSPACE_ID,
  type Id,
  type User,
  type UserStatus,
} from '@console/domain';
import {
  ConfirmationDialog,
  type ConfirmDialogData,
} from '@console/ui-confirmation-dialog';
import {
  MetricSummary,
  type MetricSummaryItem,
} from '@console/ui-metric-summary';
import { SimpleSearch } from '@console/ui-simple-search';
import { SimpleTabs, type TabOptions } from '@console/ui-simple-tabs';
import { provideTranslocoScope } from '@jsverse/transloco';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
  PosTone,
  StatusBadge,
} from '@shared/ui-common';
import { firstValueFrom } from 'rxjs';

import {
  ActivationCodeDialog,
  type ActivationCodeDialogData,
} from './activation-code-dialog/activation-code-dialog';
import {
  UserFormDialog,
  type UserFormDialogData,
  type UserFormDialogResult,
} from './user-form-dialog/user-form-dialog';
import {
  UserRoleDialog,
  type UserRoleDialogData,
} from './user-role-dialog/user-role-dialog';

type StatusFilter = 'ALL' | UserStatus;

@Component({
  selector: 'pos-console-feature-users',
  templateUrl: './users.page.html',
  providers: [provideTranslocoScope('users')],
  imports: [
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatIcon,
    MatMenuModule,
    MatTooltip,
    MetricSummary,
    PageHeader,
    PosCyberSurfaceDirective,
    SimpleSearch,
    SimpleTabs,
    StatusBadge,
  ],
})
export class UsersPage implements OnInit {
  protected readonly breakpoint = inject(BreakpointService);
  private readonly auth = inject(AuthRepo);
  private readonly sessionStore = inject(AuthSessionStore);
  private readonly access = inject(RoleAccessService);
  private readonly usersRepo = inject(UserManagementRepo);
  private readonly accessControlRepo = inject(AccessControlRepo);
  private readonly auditRepo = inject(AccessAuditRepo);
  private readonly dialog = inject(MatDialog);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly notify = inject(NotificationService);
  protected readonly i18n = inject(LocalizationService);

  protected readonly loading = signal(true);
  protected readonly busyUserId = signal<Id | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly users = signal<readonly User[]>([]);
  protected readonly roles = signal<readonly AccessRole[]>([]);
  protected readonly roleNameByUserId = signal<ReadonlyMap<Id, string>>(
    new Map(),
  );
  protected readonly roleIdByUserId = signal<ReadonlyMap<Id, Id>>(new Map());
  protected readonly permissionsByRoleId = signal<
    ReadonlyMap<Id, readonly AccessPermission[]>
  >(new Map());
  protected readonly auditEvents = signal<readonly AccessAuditEvent[]>([]);

  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<StatusFilter>('ALL');
  protected readonly statusOptions = computed<TabOptions<StatusFilter>>(() => [
    { label: this.i18n.t('users.all'), value: 'ALL', icon: 'list' },
    {
      label: this.i18n.t('users.active'),
      value: 'ACTIVE',
      icon: 'person_check',
    },
    {
      label: this.i18n.t('users.pending'),
      value: 'PENDING_ACTIVATION',
      icon: 'pending_actions',
    },
    {
      label: this.i18n.t('users.suspended'),
      value: 'SUSPENDED',
      icon: 'block',
    },
  ]);

  protected readonly activeWorkspaceId = computed(
    () => this.access.activeWorkspaceId() ?? DEFAULT_WORKSPACE_ID,
  );

  protected readonly canCreateGlobalAdmin = computed(
    () => this.access.role() === 'ADMIN',
  );

  /**
   * Phase 00-first actor (legacy fallback only when no Phase 00 session
   * exists), matching the guards' resolution for admin management checks.
   */
  private readonly currentActor = computed<User | null>(() => {
    const session = this.sessionStore.session();
    if (session) {
      return session.status === 'ACTIVE'
        ? activeSessionToUser(session)
        : null;
    }
    return this.auth.currentUser();
  });

  protected readonly summary = computed(() => {
    const all = this.users();
    return {
      total: all.length,
      active: all.filter((u) => u.status === 'ACTIVE').length,
      pending: all.filter((u) => u.status === 'PENDING_ACTIVATION').length,
      suspended: all.filter((u) => u.status === 'SUSPENDED').length,
    };
  });

  protected readonly summaryMetrics = computed<readonly MetricSummaryItem[]>(
    () => {
      const stats = this.summary();
      const formatCount = (count: number): string =>
        this.i18n.formatNumber(count) ?? String(count);

      return [
        {
          label: this.i18n.t('users.workspaceUsers'),
          value: formatCount(stats.total),
          icon: 'group',
          tone: 'kaya',
        },
        {
          label: this.i18n.t('users.active'),
          value: formatCount(stats.active),
          icon: 'person_check',
          tone: 'yasha',
        },
        {
          label: this.i18n.t('users.pendingActivation'),
          value: formatCount(stats.pending),
          icon: 'pending_actions',
          tone: 'radiance',
        },
        {
          label: this.i18n.t('users.suspended'),
          value: formatCount(stats.suspended),
          icon: 'block',
          tone: 'dagon',
        },
      ];
    },
  );

  protected readonly filteredUsers = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    return this.users().filter((user) => {
      if (status !== 'ALL' && user.status !== status) return false;
      if (!query) return true;
      return (
        user.handle.toLowerCase().includes(query) ||
        user.displayName.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query)
      );
    });
  });

  protected readonly assignableCreateRoles = computed(() => {
    const actor = this.currentActor();
    if (!actor) return [];
    const actorPermissions = this.access.permissions();
    const permsByRole = this.permissionsByRoleId();
    const workspaceId = this.activeWorkspaceId();
    return this.roles().filter(
      (role) =>
        canActorAssignRole({
          actor,
          actorPermissions,
          role,
          rolePermissions: permsByRole.get(role.id) ?? [],
          targetWorkspaceId: role.builtInRole === 'ADMIN' ? null : workspaceId,
        }).allowed,
    );
  });

  ngOnInit(): void {
    void this.loadDirectory();
  }

  async loadDirectory(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    const workspaceId = this.activeWorkspaceId();
    try {
      const [users, roles, audit] = await Promise.all([
        this.usersRepo.list({ workspaceId }),
        this.accessControlRepo.listRoles(workspaceId),
        this.auditRepo.list({ workspaceId }),
      ]);
      const roleNameById = new Map(roles.map((r) => [r.id, r.name] as const));
      const grantLists = await Promise.all(
        roles.map(async (role) => {
          const grants = await this.accessControlRepo.listGrantsForRole(
            role.id,
          );
          return [role.id, grants.map((g) => g.permission)] as const;
        }),
      );
      const assignmentPairs = await Promise.all(
        users.map(async (user) => {
          const assignment = await this.accessControlRepo.getUserRoleAssignment(
            user.id,
            user.workspaceId,
          );
          return [user.id, assignment] as const;
        }),
      );
      const roleNameMap = new Map<Id, string>();
      const roleIdMap = new Map<Id, Id>();
      for (const [userId, assignment] of assignmentPairs) {
        if (!assignment) continue;
        roleIdMap.set(userId, assignment.roleId);
        const name = roleNameById.get(assignment.roleId);
        if (name) roleNameMap.set(userId, name);
      }
      this.users.set(users);
      this.roles.set(roles);
      this.permissionsByRoleId.set(new Map(grantLists));
      this.roleNameByUserId.set(roleNameMap);
      this.roleIdByUserId.set(roleIdMap);
      this.auditEvents.set(audit);
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : this.i18n.t('users.loadFailed'),
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected isSelf(user: User): boolean {
    return user.id === this.currentActor()?.id;
  }

  protected canManageTarget(user: User): boolean {
    if (user.role === 'ADMIN' && !this.canCreateGlobalAdmin()) {
      return false;
    }
    return true;
  }

  protected roleLabelFor(user: User): string {
    return this.roleNameByUserId().get(user.id) ?? user.role;
  }

  protected statusTone(status: UserStatus): PosTone {
    switch (status) {
      case 'ACTIVE':
        return 'yasha';
      case 'PENDING_ACTIVATION':
        return 'radiance';
      case 'SUSPENDED':
        return 'dagon';
    }
  }

  protected statusLabel(status: UserStatus): string {
    switch (status) {
      case 'ACTIVE':
        return this.i18n.t('users.status.active');
      case 'PENDING_ACTIVATION':
        return this.i18n.t('users.status.pending');
      case 'SUSPENDED':
        return this.i18n.t('users.status.suspended');
    }
  }

  protected assignableRolesForUser(user: User): AccessRole[] {
    const actor = this.currentActor();
    if (!actor) return [];
    const actorPermissions = this.access.permissions();
    const permsByRole = this.permissionsByRoleId();
    return this.roles().filter(
      (role) =>
        canActorAssignRole({
          actor,
          actorPermissions,
          role,
          rolePermissions: permsByRole.get(role.id) ?? [],
          targetWorkspaceId: user.workspaceId,
        }).allowed,
    );
  }

  async openCreateUser(): Promise<void> {
    const dialogRef = this.dialog.open<
      UserFormDialog,
      UserFormDialogData,
      UserFormDialogResult
    >(UserFormDialog, {
      width: 'min(92vw, 32rem)',
      viewContainerRef: this.viewContainerRef,
      data: {
        mode: 'create',
        assignableRoles: this.assignableCreateRoles(),
        activeWorkspaceId: this.activeWorkspaceId(),
      },
    });

    const result = await firstValueFrom(dialogRef.afterClosed());
    if (result?.kind === 'created') {
      this.notify.success(
        this.i18n.t('users.messages.created', {
          handle: result.provisioned.user.handle,
        }),
      );
      await this.loadDirectory();
      this.openActivationCodeModal({
        user: result.provisioned.user,
        activationCode: result.provisioned.activationCode,
        expiresAt: result.provisioned.activationProof.expiresAt,
        reasonLabel: this.i18n.t('users.reasons.created'),
      });
    }
  }

  async openEditUser(user: User): Promise<void> {
    if (!this.canManageTarget(user)) return;
    const dialogRef = this.dialog.open<
      UserFormDialog,
      UserFormDialogData,
      UserFormDialogResult
    >(UserFormDialog, {
      width: 'min(92vw, 32rem)',
      viewContainerRef: this.viewContainerRef,
      data: {
        mode: 'edit',
        user,
        assignableRoles: [],
        activeWorkspaceId: this.activeWorkspaceId(),
      },
    });

    const result = await firstValueFrom(dialogRef.afterClosed());
    if (result?.kind === 'updated') {
      this.notify.success(
        this.i18n.t('users.messages.profileUpdated', {
          handle: result.user.handle,
        }),
      );
      await this.loadDirectory();
    }
  }

  async openAssignRole(user: User): Promise<void> {
    if (this.isSelf(user) || !this.canManageTarget(user)) return;
    const dialogRef = this.dialog.open<UserRoleDialog, UserRoleDialogData>(
      UserRoleDialog,
      {
        width: 'min(92vw, 28rem)',
        viewContainerRef: this.viewContainerRef,
        data: {
          user,
          currentRoleId: this.roleIdByUserId().get(user.id) ?? null,
          assignableRoles: this.assignableRolesForUser(user),
        },
      },
    );

    const assignment = await firstValueFrom(dialogRef.afterClosed());
    if (assignment) {
      this.notify.success(
        this.i18n.t('users.messages.roleUpdated', { handle: user.handle }),
      );
      await this.loadDirectory();
    }
  }

  async reissueActivationCode(user: User): Promise<void> {
    if (user.status !== 'PENDING_ACTIVATION' || !this.canManageTarget(user)) {
      return;
    }
    this.busyUserId.set(user.id);
    try {
      const issued = await this.usersRepo.reissueActivationCode(user.id);
      await this.loadDirectory();
      this.openActivationCodeModal({
        user,
        activationCode: issued.activationCode,
        expiresAt: issued.activationProof.expiresAt,
        reasonLabel: this.i18n.t('users.reasons.reissued'),
      });
    } catch (error) {
      this.notify.error(this.i18n.t('users.errors.reissueCode'));
    } finally {
      this.busyUserId.set(null);
    }
  }

  async revokeActivationCode(user: User): Promise<void> {
    if (user.status !== 'PENDING_ACTIVATION' || !this.canManageTarget(user)) {
      return;
    }
    const confirmed = await this.confirm({
      title: this.i18n.t('users.confirmations.revokeTitle'),
      subtitle: `@${user.handle}`,
      message: this.i18n.t('users.confirmations.revokeMessage'),
      confirmText: this.i18n.t('users.confirmations.revokeConfirm'),
      tone: 'warning',
      telemetryCode: 'AUTH.REVOKE',
    });
    if (!confirmed) return;

    this.busyUserId.set(user.id);
    try {
      await this.usersRepo.revokeActivationCode(user.id);
      this.notify.info(
        this.i18n.t('users.messages.activationCodeRevoked', {
          handle: user.handle,
        }),
      );
      await this.loadDirectory();
    } catch (error) {
      this.notify.error(this.i18n.t('users.errors.revokeCode'));
    } finally {
      this.busyUserId.set(null);
    }
  }

  async initiatePinReset(user: User): Promise<void> {
    if (!this.canManageTarget(user)) return;
    const confirmed = await this.confirm({
      title: this.i18n.t('users.confirmations.pinResetTitle'),
      subtitle: `@${user.handle}`,
      message: this.i18n.t('users.confirmations.pinResetMessage'),
      confirmText: this.i18n.t('users.confirmations.pinResetConfirm'),
      tone: 'warning',
      telemetryCode: 'AUTH.PIN_RESET',
    });
    if (!confirmed) return;

    this.busyUserId.set(user.id);
    try {
      const issued = await this.usersRepo.initiatePinReset(user.id);
      await this.loadDirectory();
      this.openActivationCodeModal({
        user: { ...user, status: 'PENDING_ACTIVATION' },
        activationCode: issued.activationCode,
        expiresAt: issued.activationProof.expiresAt,
        reasonLabel: this.i18n.t('users.reasons.pinReset'),
      });
    } catch (error) {
      this.notify.error(this.i18n.t('users.errors.pinReset'));
    } finally {
      this.busyUserId.set(null);
    }
  }

  async toggleSuspend(user: User): Promise<void> {
    if (this.isSelf(user) || !this.canManageTarget(user)) return;
    const suspending = user.status !== 'SUSPENDED';
    const confirmed = await this.confirm({
      title: this.i18n.t(
        suspending
          ? 'users.confirmations.suspendTitle'
          : 'users.confirmations.reactivateTitle',
      ),
      subtitle: `@${user.handle}`,
      message: this.i18n.t(
        suspending
          ? 'users.confirmations.suspendMessage'
          : 'users.confirmations.reactivateMessage',
      ),
      confirmText: this.i18n.t(
        suspending
          ? 'users.confirmations.suspendConfirm'
          : 'users.confirmations.reactivateConfirm',
      ),
      tone: suspending ? 'danger' : 'info',
      telemetryCode: suspending ? 'AUTH.SUSPEND' : 'AUTH.REACTIVATE',
    });
    if (!confirmed) return;

    this.busyUserId.set(user.id);
    try {
      if (suspending) {
        await this.usersRepo.suspend(user.id);
        this.notify.warning(
          this.i18n.t('users.messages.suspended', { handle: user.handle }),
        );
      } else {
        await this.usersRepo.reactivate(user.id);
        this.notify.success(
          this.i18n.t('users.messages.reactivated', { handle: user.handle }),
        );
      }
      await this.loadDirectory();
    } catch (error) {
      this.notify.error(this.i18n.t('users.errors.statusUpdate'));
    } finally {
      this.busyUserId.set(null);
    }
  }

  private openActivationCodeModal(data: ActivationCodeDialogData): void {
    this.dialog.open<ActivationCodeDialog, ActivationCodeDialogData>(
      ActivationCodeDialog,
      {
        width: 'min(92vw, 30rem)',
        disableClose: true,
        viewContainerRef: this.viewContainerRef,
        data,
      },
    );
  }

  private async confirm(data: ConfirmDialogData): Promise<boolean> {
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
