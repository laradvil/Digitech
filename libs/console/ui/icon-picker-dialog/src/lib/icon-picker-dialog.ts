import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { LocalizationService } from '@lib/console-core';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { PosIcon } from '@lib/console-domain';

export interface IconPickerDialogData {
  dialogTitle: string;
  iconName?: string;
}

@Component({
  selector: 'pos-console-ui-icon-picker-dialog',
  templateUrl: './icon-picker-dialog.html',
  styleUrl: './icon-picker-dialog.css',
  imports: [
    DialogShell,
    FormField,
    MatFormFieldModule,
    MatInput,
    MatIcon,
    MatIconButton,
    MatButton,
  ],
})
export class IconPickerDialog {
  readonly dialogRef = inject(MatDialogRef<IconPickerDialog, PosIcon | null>);
  readonly data = inject<IconPickerDialogData>(MAT_DIALOG_DATA);
  protected readonly i18n = inject(LocalizationService);
  readonly formModel = signal<PosIcon>('local_drink');
  readonly form = form(this.formModel, (schema) => {
    required(schema, {
      message: this.i18n.t('console.iconPicker.nameRequired'),
    });
  });

  submit(e: Event): void {
    e.preventDefault();
    this.close(this.form().value());
  }

  close(color: PosIcon | null = null): void {
    this.dialogRef.close(color);
  }

  constructor() {
    if (this.data?.iconName) {
      this.form().value.set(this.data.iconName);
    }
  }
}
