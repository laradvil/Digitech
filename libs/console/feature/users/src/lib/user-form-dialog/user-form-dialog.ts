import { Component, computed, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { provideTranslocoScope } from '@jsverse/transloco';
import { LocalizationService } from '@lib/console-core';
import {
  ProvisionedUserResult,
  UserManagementRepo,
} from '@lib/console-data-access';
import type { AccessRole, User, WorkspaceId } from '@lib/console-domain';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import {
  PosCyberSurfaceDirective,
  PosToneDirective,
} from '@lib/shared-ui-common';

export interface UserFormDialogData {
  readonly mode: 'create' | 'edit';
  readonly user?: User;
  readonly assignableRoles: readonly AccessRole[];
  readonly activeWorkspaceId: WorkspaceId;
}

export type UserFormDialogResult =
  | { readonly kind: 'created'; readonly provisioned: ProvisionedUserResult }
  | { readonly kind: 'updated'; readonly user: User };

@Component({
  selector: 'pos-console-feature-user-form-dialog',
  templateUrl: './user-form-dialog.html',
  providers: [provideTranslocoScope('users')],
  imports: [
    DialogShell,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIcon,
    MatInputModule,
    MatProgressSpinner,
    MatSelectModule,
    PosCyberSurfaceDirective,
    PosToneDirective,
    ReactiveFormsModule,
  ],
})
export class UserFormDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly usersRepo = inject(UserManagementRepo);
  private readonly dialogRef = inject(
    MatDialogRef<UserFormDialog, UserFormDialogResult>,
  );
  protected readonly data = inject<UserFormDialogData>(MAT_DIALOG_DATA);
  protected readonly i18n = inject(LocalizationService);

  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly isCreate = computed(() => this.data.mode === 'create');
  protected readonly defaultRoleId = computed(
    () =>
      this.data.assignableRoles.find((r) => r.builtInRole === 'CASHIER')?.id ??
      this.data.assignableRoles[0]?.id ??
      '',
  );

  protected readonly form = this.fb.group({
    handle: [
      this.data.user?.handle ?? '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(32)],
    ],
    displayName: [
      this.data.user?.displayName ?? '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(32)],
    ],
    email: [
      this.data.user?.email ?? '',
      [Validators.required, Validators.email, Validators.minLength(12)],
    ],
    roleId: [
      this.defaultRoleId(),
      this.isCreate() ? [Validators.required] : [],
    ],
    bio: [this.data.user?.bio ?? '', [Validators.maxLength(500)]],
  });

  protected async submit(): Promise<void> {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errorMessage.set(null);
    const raw = this.form.getRawValue();

    try {
      if (this.isCreate()) {
        const selectedRole = this.data.assignableRoles.find(
          (role) => role.id === raw.roleId,
        );
        const workspaceId =
          selectedRole?.builtInRole === 'ADMIN'
            ? null
            : this.data.activeWorkspaceId;
        const provisioned = await this.usersRepo.createPendingUser({
          handle: raw.handle.trim().toLowerCase(),
          displayName: raw.displayName.trim(),
          email: raw.email.trim(),
          roleId: raw.roleId,
          workspaceId,
          bio: raw.bio.trim() ? raw.bio.trim() : null,
        });
        this.dialogRef.close({ kind: 'created', provisioned });
        return;
      }

      if (!this.data.user) {
        throw new Error('Target user is required for editing.');
      }

      const updated = await this.usersRepo.updateProfile(this.data.user.id, {
        displayName: raw.displayName.trim(),
        email: raw.email.trim(),
        bio: raw.bio.trim() ? raw.bio.trim() : null,
      });
      this.dialogRef.close({ kind: 'updated', user: updated });
    } catch (error) {
      this.errorMessage.set(this.i18n.t('users.dialogs.saveFailed'));
    } finally {
      this.saving.set(false);
    }
  }

  protected close(): void {
    if (!this.saving()) {
      this.dialogRef.close();
    }
  }
}
