import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService, NotificationService } from '@lib/console-core';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import type { ISODate, User } from '@lib/shared-domain';
import { PosCyberSurfaceDirective, StatusBadge } from '@lib/shared-ui';

export interface ActivationCodeDialogData {
  readonly user: User;
  readonly activationCode: string;
  readonly expiresAt: ISODate;
  readonly reasonLabel: string;
}

@Component({
  selector: 'pos-console-feature-activation-code-dialog',
  templateUrl: './activation-code-dialog.html',
  imports: [
    DialogShell,
    MatButtonModule,
    MatDialogModule,
    MatIcon,
    PosCyberSurfaceDirective,
    StatusBadge,
  ],
})
export class ActivationCodeDialog {
  private readonly dialogRef = inject(MatDialogRef<ActivationCodeDialog, void>);
  private readonly notify = inject(NotificationService);
  protected readonly i18n = inject(LocalizationService);
  protected readonly data = inject<ActivationCodeDialogData>(MAT_DIALOG_DATA);
  protected readonly copied = signal(false);

  protected async copyCode(): Promise<void> {
    try {
      await globalThis.navigator?.clipboard?.writeText(
        this.data.activationCode,
      );
      this.copied.set(true);
      this.notify.success('Activation code copied to clipboard.');
    } catch {
      this.notify.warning('Copy failed. Record the code manually before closing.');
    }
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
