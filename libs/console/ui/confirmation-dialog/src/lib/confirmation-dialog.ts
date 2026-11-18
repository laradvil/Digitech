import { Component, inject, ViewEncapsulation } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { DialogShell } from '@lib/console-ui-dialog-shell';

export interface ConfirmDialogData {
  title: string;
  subtitle?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  icon?: string;
  tone?: 'danger' | 'warning' | 'info';
  telemetryCode?: string;
}

@Component({
  selector: 'pos-console-ui-confirmation-dialog',
  templateUrl: './confirmation-dialog.html',
  styleUrl: './confirmation-dialog.css',
  encapsulation: ViewEncapsulation.None,
  imports: [MatDialogModule, MatButtonModule, MatIcon, DialogShell],
})
export class ConfirmationDialog {
  readonly dialogRef = inject(MatDialogRef<ConfirmationDialog, boolean>);
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);

  get tone(): 'danger' | 'warning' | 'info' {
    return this.data.tone ?? 'info';
  }

  get iconName(): string {
    if (this.data.icon) return this.data.icon;
    if (this.tone === 'danger') return 'warning';
    if (this.tone === 'warning') return 'bolt';
    return 'verified_user';
  }

  close(confirmed = false): void {
    this.dialogRef.close(confirmed);
  }
}
