import { Component, inject, Service } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogConfig,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';

export interface ShortcutsHintDialogData {
  readonly dialogTitle?: string;
  readonly closeLabel?: string;
  readonly shortcuts: readonly (readonly [string, string])[];
}

@Component({
  selector: 'pos-shared-ui-shortcuts-hint-dialog',
  styleUrl: 'shortcuts-hint-dialog.css',
  imports: [MatIcon, MatIconButton],
  template: `
    <div class="pos-shortcuts-hint">
      <div class="pos-shortcuts-hint__heading">
        <h2 mat-dialog-title>{{ data.dialogTitle ?? 'Shortcuts' }}</h2>
        <button
          matIconButton
          type="button"
          [attr.aria-label]="data.closeLabel ?? 'Close'"
          (click)="close()"
        >
          <mat-icon>close</mat-icon>
        </button>
      </div>
      <dl>
        @for (shortcut of data.shortcuts; track shortcut[0]) {
          <div>
            <dt>{{ shortcut[0] }}</dt>
            <dd>{{ shortcut[1] }}</dd>
          </div>
        }
      </dl>
    </div>
  `,
})
class Dialog {
  readonly data = inject<ShortcutsHintDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ShortcutsHintDialogData>);
  close(): void {
    this.ref.close();
  }
}

@Service()
export class ShortcutsHintDialog {
  private readonly dialog = inject(MatDialog);
  open(config: MatDialogConfig<ShortcutsHintDialogData>) {
    return this.dialog.open(Dialog, {
      width: '360px',
      maxWidth: '92vw',
      autoFocus: 'dialog',
      panelClass: 'pos-shortcuts-hint-dialog-panel',
      backdropClass: 'pos-shortcuts-hint-dialog-backdrop',
      ...config,
      data: config.data ?? [],
    });
  }
}
