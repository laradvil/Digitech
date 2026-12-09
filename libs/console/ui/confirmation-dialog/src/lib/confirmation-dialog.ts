import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService } from '@lib/console-core';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { PosTone, PosToneDirective } from '@lib/shared-ui-common';

export interface ConfirmDialogData {
  title: string;
  subtitle?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  icon?: string;
  tone?: 'danger' | 'warning' | 'info';
  telemetryCode?: string;
  review?: ConfirmationReviewData;
}

export interface ConfirmationReviewData {
  heading: string;
  itemCount: string;
  items: readonly {
    title: string;
    detail?: string;
    note?: string;
    amount?: string;
  }[];
  summary: readonly {
    label: string;
    value: string;
    emphasize?: boolean;
  }[];
}

@Component({
  selector: 'pos-console-ui-confirmation-dialog',
  templateUrl: './confirmation-dialog.html',
  styleUrl: './confirmation-dialog.css',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatExpansionModule,
    MatIcon,
    DialogShell,
    PosToneDirective,
  ],
})
export class ConfirmationDialog {
  readonly dialogRef = inject(MatDialogRef<ConfirmationDialog, boolean>);
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  protected readonly i18n = inject(LocalizationService);

  get tone(): 'danger' | 'warning' | 'info' {
    return this.data.tone ?? 'info';
  }

  readonly resolvedTone = computed<PosTone>(() => {
    switch (this.tone) {
      case 'danger':
        return 'dagon';
      case 'warning':
        return 'radiance';
      default:
        return 'kaya';
    }
  });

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
