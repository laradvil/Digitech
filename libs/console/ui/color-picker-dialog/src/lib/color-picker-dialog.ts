import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { form, FormField, maxLength, required } from '@angular/forms/signals';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { LocalizationService } from '@lib/console-core';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { ColorPreset } from '@lib/console-domain';

export interface ColorPickerDialogData {
  dialogTitle: string;
  color?: ColorPreset;
}

@Component({
  selector: 'pos-console-ui-color-picker-dialog',
  templateUrl: './color-picker-dialog.html',
  styleUrl: './color-picker-dialog.css',
  encapsulation: ViewEncapsulation.None,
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
export class ColorPickerDialog {
  readonly dialogRef = inject(
    MatDialogRef<ColorPickerDialog, ColorPreset | null>,
  );
  readonly data = inject<ColorPickerDialogData>(MAT_DIALOG_DATA);
  protected readonly i18n = inject(LocalizationService);
  readonly formModel = signal<ColorPreset>({
    name: this.i18n.t('console.colorPicker.defaultName'),
    hex: '#FFFFFF',
  });
  readonly form = form(this.formModel, (schema) => {
    required(schema.name, {
      message: this.i18n.t('console.colorPicker.nameRequired'),
    });
    required(schema.hex, {
      message: this.i18n.t('console.colorPicker.codeRequired'),
    });
    maxLength(schema.hex, 7, {
      message: this.i18n.t('console.colorPicker.codeTooLong'),
    });
  });

  submit(e: Event): void {
    e.preventDefault();
    this.close(this.form().value());
  }

  close(color: ColorPreset | null = null): void {
    this.dialogRef.close(color);
  }

  constructor() {
    if (this.data?.color) {
      this.form().value.set(this.data.color);
    }
  }
}
