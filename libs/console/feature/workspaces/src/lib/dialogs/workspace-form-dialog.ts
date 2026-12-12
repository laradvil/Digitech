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
import { provideTranslocoScope } from '@jsverse/transloco';
import { LocalizationService } from '@lib/console-core';
import {
  WorkspaceRepo,
  type WorkspaceSetupResult,
} from '@lib/console-data-access';
import type { Workspace } from '@lib/console-domain';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import {
  PosCyberSurfaceDirective,
  PosToneDirective,
} from '@lib/shared-ui-common';

export type WorkspaceFormDialogData =
  | { readonly mode: 'create' }
  | { readonly mode: 'edit'; readonly workspace: Workspace };

export type WorkspaceFormDialogResult =
  | { readonly kind: 'created'; readonly setup: WorkspaceSetupResult }
  | { readonly kind: 'updated'; readonly workspace: Workspace };

@Component({
  selector: 'pos-console-feature-workspace-form-dialog',
  templateUrl: './workspace-form-dialog.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    DialogShell,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIcon,
    MatInputModule,
    MatProgressSpinner,
    PosCyberSurfaceDirective,
    PosToneDirective,
    ReactiveFormsModule,
  ],
})
export class WorkspaceFormDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly repo = inject(WorkspaceRepo);
  protected readonly i18n = inject(LocalizationService);
  private readonly dialogRef = inject(
    MatDialogRef<WorkspaceFormDialog, WorkspaceFormDialogResult>,
  );
  protected readonly data = inject<WorkspaceFormDialogData>(MAT_DIALOG_DATA);
  protected readonly isCreate = computed(() => this.data.mode === 'create');
  protected readonly dialogSubtitle = computed(() =>
    this.data.mode === 'create'
      ? this.i18n.t('shell.workspaceForm.createSubtitle')
      : this.i18n.t('shell.workspaceForm.editSubtitle', {
          name: this.data.workspace.name,
        }),
  );
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.group({
    name: [
      this.data.mode === 'edit' ? this.data.workspace.name : '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(64)],
    ],
    slug: [
      this.data.mode === 'edit' ? this.data.workspace.slug : '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(64),
        Validators.pattern(/^[a-z0-9-]+$/i),
      ],
    ],
    handle: [
      '',
      this.data.mode === 'create'
        ? [
            Validators.required,
            Validators.minLength(2),
            Validators.maxLength(32),
          ]
        : [],
    ],
    displayName: [
      '',
      this.data.mode === 'create'
        ? [
            Validators.required,
            Validators.minLength(2),
            Validators.maxLength(32),
          ]
        : [],
    ],
    email: [
      '',
      this.data.mode === 'create'
        ? [Validators.required, Validators.email, Validators.minLength(12)]
        : [],
    ],
  });

  protected close(): void {
    this.dialogRef.close();
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errorMessage.set(null);
    const value = this.form.getRawValue();
    try {
      if (this.data.mode === 'create') {
        const setup = await this.repo.createSetup({
          name: value.name,
          slug: value.slug,
          owner: {
            handle: value.handle,
            displayName: value.displayName,
            email: value.email,
          },
        });
        this.dialogRef.close({ kind: 'created', setup });
      } else {
        const workspace = await this.repo.update(this.data.workspace.id, {
          name: value.name,
          slug: value.slug,
        });
        this.dialogRef.close({ kind: 'updated', workspace });
      }
    } catch (error) {
      this.errorMessage.set(
        error instanceof Error
          ? error.message
          : this.i18n.t('shell.workspaceForm.saveFailed'),
      );
    } finally {
      this.saving.set(false);
    }
  }
}
