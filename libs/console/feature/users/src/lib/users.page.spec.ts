import { ViewContainerRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { LocalizationService, NotificationService } from '@console/core';
import { AuthRepo, UserManagementRepo } from '@console/data-access';
// Test-only dependency on the mock data-access lib; tools/eslint/boundaries.mjs
// documents mock as used by feature/data-access, but the type:feature rule
// omits type:mock. This is a test-only exception.
// eslint-disable-next-line @nx/enforce-module-boundaries
import { provideConsoleDataAccessMock } from '@console/data-access-mock';
import { DEFAULT_WORKSPACE_ID } from '@console/domain';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActivationCodeDialog } from './activation-code-dialog/activation-code-dialog';
import { UserFormDialog } from './user-form-dialog/user-form-dialog';
import { UsersPage } from './users.page';

describe('UsersPage', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  function setup(initialUserId: string | null = 'u-owner-1') {
    const dialogOpen = vi.fn();
    const notify = {
      info: vi.fn(),
      success: vi.fn(),
      warning: vi.fn(),
      error: vi.fn(),
    };
    const i18n = {
      t: (key: string) => key,
      formatDate: (value: string) => value,
    };

    TestBed.configureTestingModule({
      providers: [
        provideConsoleDataAccessMock({
          latencyMs: 0,
          persistUser: false,
          initialUserId,
        }),
        { provide: MatDialog, useValue: { open: dialogOpen } },
        { provide: ViewContainerRef, useValue: {} },
        { provide: NotificationService, useValue: notify },
        { provide: LocalizationService, useValue: i18n },
      ],
    });

    const auth = TestBed.inject(AuthRepo);
    const usersRepo = TestBed.inject(UserManagementRepo);
    const page = TestBed.runInInjectionContext(() => new UsersPage());

    return { page, auth, usersRepo, dialogOpen, notify };
  }

  it('loads workspace users, excludes global ADMIN for OWNER, and filters search/status', async () => {
    const { page } = setup('u-owner-1');
    await page.loadDirectory();

    const loaded = page as unknown as {
      users: () => readonly { id: string; role: string }[];
      filteredUsers: () => readonly { id: string }[];
      assignableCreateRoles: () => readonly { builtInRole: string | null }[];
      searchQuery: { set: (value: string) => void };
      statusFilter: { set: (value: string) => void };
    };

    expect(loaded.users().some((u) => u.id === 'u-admin')).toBe(false);
    expect(loaded.users().some((u) => u.id === 'u-cashier-pending')).toBe(true);
    expect(loaded.users().some((u) => u.id === 'u-cashier-suspended')).toBe(
      true,
    );
    expect(
      loaded
        .assignableCreateRoles()
        .some((role) => role.builtInRole === 'ADMIN'),
    ).toBe(false);
    expect(
      loaded.assignableCreateRoles().map((role) => role.builtInRole),
    ).toEqual(['OWNER', 'CASHIER']);

    loaded.statusFilter.set('PENDING_ACTIVATION');
    expect(loaded.filteredUsers().map((u) => u.id)).toEqual([
      'u-cashier-pending',
    ]);

    loaded.statusFilter.set('ALL');
    loaded.searchQuery.set('half-crab');
    expect(loaded.filteredUsers().map((u) => u.id)).toEqual(['u-cashier-2']);
  });

  it('opens one-time activation code modal after creating a pending user and after PIN reset', async () => {
    const { page, usersRepo, dialogOpen } = setup('u-owner-1');
    await page.loadDirectory();

    const provisioned = await usersRepo.createPendingUser({
      handle: 'floor-cashier',
      displayName: 'Floor Cashier',
      email: 'floorcashier@posisu.local',
      roleId: 'ws-default:role-cashier',
      workspaceId: DEFAULT_WORKSPACE_ID,
    });

    dialogOpen.mockReturnValueOnce({
      afterClosed: () => of({ kind: 'created', provisioned }),
    });
    dialogOpen.mockReturnValueOnce({
      afterClosed: () => of(undefined),
    });

    await page.openCreateUser();
    expect(dialogOpen).toHaveBeenNthCalledWith(
      1,
      UserFormDialog,
      expect.anything(),
    );
    expect(dialogOpen).toHaveBeenNthCalledWith(
      2,
      ActivationCodeDialog,
      expect.objectContaining({
        disableClose: true,
        data: expect.objectContaining({
          activationCode: provisioned.activationCode,
        }),
      }),
    );

    dialogOpen.mockReset();
    dialogOpen.mockReturnValueOnce({ afterClosed: () => of(true) });
    dialogOpen.mockReturnValueOnce({ afterClosed: () => of(undefined) });

    await page.initiatePinReset(provisioned.user);
    expect(dialogOpen).toHaveBeenNthCalledWith(
      2,
      ActivationCodeDialog,
      expect.objectContaining({
        disableClose: true,
        data: expect.objectContaining({
          reasonLabel: 'users.reasons.pinReset',
        }),
      }),
    );
  });

  it('blocks self-suspension and last-owner suspension while allowing cashier suspend/reactivate', async () => {
    const { page, dialogOpen, notify } = setup('u-admin');
    await page.loadDirectory();

    const users = page as unknown as {
      users: () => readonly {
        id: string;
        handle: string;
        displayName: string;
        email: string;
        role: 'CASHIER' | 'OWNER' | 'ADMIN';
        status: 'PENDING_ACTIVATION' | 'ACTIVE' | 'SUSPENDED';
        workspaceId: string | null;
        avatarUrl: string | null;
        bio: string | null;
        createdAt: string;
      }[];
      auditEvents: () => readonly { action: string }[];
    };

    const owner = users.users().find((u) => u.id === 'u-owner-1');
    const cashier = users.users().find((u) => u.id === 'u-cashier-1');
    if (!owner || !cashier) throw new Error('Expected seeded users.');

    dialogOpen.mockReturnValue({ afterClosed: () => of(true) });
    await page.toggleSuspend(owner);
    expect(notify.error).toHaveBeenCalled();

    await page.toggleSuspend(cashier);
    const updatedCashier = users.users().find((u) => u.id === 'u-cashier-1');
    expect(updatedCashier?.status).toBe('SUSPENDED');
    expect(
      users.auditEvents().some((event) => event.action === 'USER_SUSPENDED'),
    ).toBe(true);

    if (!updatedCashier) throw new Error('Expected suspended cashier.');
    await page.toggleSuspend(updatedCashier);
    expect(users.users().find((u) => u.id === 'u-cashier-1')?.status).toBe(
      'ACTIVE',
    );
  });
});
