import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MatDialogModule,
  MatDialogRef,
  MAT_DIALOG_DATA,
} from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { provideTranslocoScope } from '@jsverse/transloco';
import { LocalizationService } from '@lib/console-core';
import { DialogShell } from '@lib/console-ui-dialog-shell';

@Component({
  selector: 'pos-console-feature-workspace-activation-code-dialog',
  styleUrl: './workspace-activation-code-dialog.css',
  providers: [provideTranslocoScope('shell')],
  imports: [DialogShell, MatButtonModule, MatDialogModule, MatIcon],
  template: `
    <pos-console-ui-dialog-shell
      tone="radiance"
      iconName="key"
      [headerTag]="i18n.t('shell.workspaces.activation.headerTag')"
      [dialogTitle]="i18n.t('shell.workspaces.activation.title')"
      [dialogSubtitle]="
        i18n.t('shell.workspaces.activation.subtitle', { handle: data.handle })
      "
      (closeDialog)="close()"
    >
      <div class="code-dialog">
        <code class="activation-code">{{ data.code }}</code>
        @if (copied()) {
          <p role="status" class="copy-status">
            {{ i18n.t('shell.workspaces.activation.copied') }}
          </p>
        } @else if (copyFailed()) {
          <p role="status" class="copy-status">
            {{ i18n.t('shell.workspaces.activation.copyFailed') }}
          </p>
        }
      </div>
      <mat-dialog-actions align="end">
        <button matButton type="button" (click)="copy()">
          <mat-icon>content_copy</mat-icon>
          {{ i18n.t('shell.workspaces.activation.copy') }}
        </button>
        <button matButton="filled" type="button" (click)="close()">
          {{ i18n.t('shell.workspaces.activation.done') }}
        </button>
      </mat-dialog-actions>
    </pos-console-ui-dialog-shell>
  `,
})
export class WorkspaceActivationCodeDialog {
  private readonly dialogRef = inject(
    MatDialogRef<WorkspaceActivationCodeDialog>,
  );
  protected readonly data = inject<{ handle: string; code: string }>(
    MAT_DIALOG_DATA,
  );
  protected readonly i18n = inject(LocalizationService);
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  protected async copy(): Promise<void> {
    try {
      await globalThis.navigator.clipboard.writeText(this.data.code);
      this.copied.set(true);
      this.copyFailed.set(false);
    } catch {
      this.copied.set(false);
      this.copyFailed.set(true);
    }
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
