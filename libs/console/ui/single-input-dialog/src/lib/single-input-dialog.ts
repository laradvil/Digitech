import { Component, inject, ViewEncapsulation } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { LocalizationService } from '@lib/console-core';
import { DialogShell } from '@lib/console-ui-dialog-shell';

export interface SingleInputDialogData {
  title: string;
  subtitle?: string;
  label: string;
  placeholder?: string;
  initialValue?: string;
  prefixIcon?: string;
  hint?: string;
  confirmText?: string;
  cancelText?: string;
  maxLength?: number;
  required?: boolean;
  inputType?: 'text' | 'password' | 'number' | 'url';
}

@Component({
  selector: 'pos-console-ui-single-input-dialog',
  templateUrl: './single-input-dialog.html',
  styleUrl: './single-input-dialog.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    DialogShell,
  ],
})
export class SingleInputDialog {
  readonly dialogRef = inject(MatDialogRef<SingleInputDialog, string | null>);
  readonly data = inject<SingleInputDialogData>(MAT_DIALOG_DATA);
  protected readonly i18n = inject(LocalizationService);

  readonly maxLen = this.data.maxLength ?? 48;
  readonly valueControl = new FormControl<string>(
    this.data.initialValue ?? '',
    {
      nonNullable: true,
      validators: this.data.required !== false ? [Validators.required] : [],
    },
  );

  submit(e: Event): void {
    e.preventDefault();
    if (this.valueControl.invalid) {
      this.valueControl.markAsTouched();
      return;
    }
    const trimmed = this.valueControl.value.trim();
    if (this.data.required !== false && !trimmed) {
      this.valueControl.setErrors({ required: true });
      return;
    }
    this.dialogRef.close(trimmed);
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
