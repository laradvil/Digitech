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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import type { AccessPermission, AccessRole } from '@lib/console-domain';
import { PosCyberSurfaceDirective } from '@lib/shared-ui-common';

import { ACCESS_PERMISSION_OPTIONS } from './access-permissions';

export interface AccessRoleEditorData {
  readonly role?: AccessRole;
  readonly permissions: readonly AccessPermission[];
  readonly availablePermissions: readonly AccessPermission[];
}

export interface AccessRoleEditorResult {
  readonly name: string;
  readonly description: string | null;
  readonly permissions: readonly AccessPermission[];
}

@Component({
  selector: 'pos-console-settings-access-role-editor',
  templateUrl: './access-role-editor.html',
  providers: [provideTranslocoScope('access-admin')],
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIcon,
    MatInputModule,
    PosCyberSurfaceDirective,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
})
export class AccessRoleEditor {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialogRef = inject(
    MatDialogRef<AccessRoleEditor, AccessRoleEditorResult>,
  );
  protected readonly data = inject<AccessRoleEditorData>(MAT_DIALOG_DATA);
  protected readonly selectedPermissions = signal<ReadonlySet<AccessPermission>>(
    new Set(this.data.permissions),
  );
  protected readonly permissionOptions = ACCESS_PERMISSION_OPTIONS.filter(
    (option) => this.data.availablePermissions.includes(option.permission),
  );
  protected readonly form = this.fb.group({
    name: [
      this.data.role?.name ?? '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(48)],
    ],
    description: [
      this.data.role?.description ?? '',
      [Validators.maxLength(240)],
    ],
  });

  protected isSelected(permission: AccessPermission): boolean {
    return this.selectedPermissions().has(permission);
  }

  protected togglePermission(
    permission: AccessPermission,
    checked: boolean,
  ): void {
    this.selectedPermissions.update((current) => {
      const next = new Set(current);
      if (checked) next.add(permission);
      else next.delete(permission);
      return next;
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.dialogRef.close({
      name: value.name.trim(),
      description: value.description.trim() || null,
      permissions: [...this.selectedPermissions()],
    });
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
