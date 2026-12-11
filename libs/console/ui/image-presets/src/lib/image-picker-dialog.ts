import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService } from '@lib/console-core';
import { ImagePreset } from '@lib/console-domain';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { ImageSelectInput } from '@lib/console-ui-image-select-input';

export interface ImagePickerDialogResult {
  readonly selectedImagePath: string;
  readonly selectedUrl: string;
}

export interface ImagePickerDialogData {
  readonly title?: string;
  readonly subtitle?: string;
  readonly selectedImagePath: string;
  readonly selectedUrl: string;
  readonly images: readonly ImagePreset[];
}

@Component({
  selector: 'pos-console-feature-image-picker-dialog',
  templateUrl: './image-picker-dialog.html',
  styleUrl: './image-picker-dialog.css',
  imports: [ImageSelectInput, DialogShell, MatIcon, MatButtonModule],
})
export class ImagePickerDialog {
  readonly data = inject<ImagePickerDialogData>(MAT_DIALOG_DATA);
  protected readonly i18n = inject(LocalizationService);
  readonly selectedPath = signal(
    this.data.selectedImagePath || this.data.selectedUrl,
  );
  readonly selectedUrl = signal(this.data.selectedUrl ?? '');
  readonly dialogRef =
    inject<MatDialogRef<ImagePickerDialog, ImagePickerDialogResult>>(
      MatDialogRef,
    );

  close(withData = false): void {
    if (!withData) {
      this.dialogRef.close();
      return;
    }
    this.dialogRef.close({
      selectedImagePath: this.selectedPath(),
      selectedUrl: this.selectedUrl(),
    });
  }
}
