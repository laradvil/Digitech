import { Component, inject, signal } from '@angular/core';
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
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { provideTranslocoScope } from '@jsverse/transloco';
import { LocalizationService } from '@lib/console-core';
import { UserManagementRepo } from '@lib/console-data-access';
import type {
  AccessRole,
  Id,
  User,
  UserRoleAssignment,
} from '@lib/console-domain';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import {
  PosCyberSurfaceDirective,
  PosToneDirective,
} from '@lib/shared-ui-common';

export interface UserRoleDialogData {
  readonly user: User;
  readonly currentRoleId: Id | null;
  readonly assignableRoles: readonly AccessRole[];
}

@Component({
  selector: 'pos-console-feature-user-role-dialog',
  templateUrl: './user-role-dialog.html',
  providers: [provideTranslocoScope('users')],
  imports: [
    DialogShell,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIcon,
    MatProgressSpinner,
    MatSelectModule,
    PosCyberSurfaceDirective,
    PosToneDirective,
    ReactiveFormsModule,
  ],
})
export class UserRoleDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly usersRepo = inject(UserManagementRepo);
  private readonly dialogRef = inject(
    MatDialogRef<UserRoleDialog, UserRoleAssignment>,
  );
  protected readonly data = inject<UserRoleDialogData>(MAT_DIALOG_DATA);
  protected readonly i18n = inject(LocalizationService);

  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.group({
    roleId: [
      this.data.currentRoleId ?? this.data.assignableRoles[0]?.id ?? '',
      [Validators.required],
    ],
  });

  protected async submit(): Promise<void> {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errorMessage.set(null);

    try {
      const { roleId } = this.form.getRawValue();
      const assignment = await this.usersRepo.assignRole({
        userId: this.data.user.id,
        workspaceId: this.data.user.workspaceId,
        roleId,
      });
      this.dialogRef.close(assignment);
    } catch (error) {
      this.errorMessage.set(this.i18n.t('users.dialogs.assignFailed'));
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
