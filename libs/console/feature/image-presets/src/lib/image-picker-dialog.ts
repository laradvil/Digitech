import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ImagePresetsStore } from '@lib/console-data-access';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { ImageSelectInput } from '@lib/console-ui-image-select-input';
import { StringUtil } from '@lib/shared-utils';

export interface ImagePickerDialogResult {
  selectedUrl: string;
}

export interface ImagePickerDialogData {
  title?: string;
  subtitle?: string;
  selectedUrl: string;
}

@Component({
  selector: 'pos-console-feature-image-picker-dialog',
  templateUrl: './image-picker-dialog.html',
  styleUrl: './image-picker-dialog.css',
  encapsulation: ViewEncapsulation.None,
  imports: [ImageSelectInput, DialogShell, MatIcon, MatButtonModule],
})
export class ImagePickerDialog {
  readonly data = inject<ImagePickerDialogData>(MAT_DIALOG_DATA);
  readonly store = inject(ImagePresetsStore);
  readonly snackBar = inject(MatSnackBar);
  readonly dialogRef =
    inject<MatDialogRef<ImagePickerDialog, ImagePickerDialogResult>>(
      MatDialogRef,
    );
  readonly formModel = signal<string>(this.data.selectedUrl ?? '');
  readonly form = form(this.formModel);

  onAddImage = async (url: string) => {
    try {
      const label = `${this.title}-${StringUtil.randomInRange(3)}`;
      await this.store.addItem({ url, label });
      this.notify('Image added!');
    } catch (e) {
      this.notify(e);
    }
  };

  onRemoveImage = async (url: string) => {
    try {
      await this.store.removeItem(url);
      this.notify('Image removed!');
    } catch (e) {
      this.notify(e);
    }
  };

  title(): string {
    return this.data.title ?? 'Image Picker';
  }

  close(withData = false): void {
    if (!withData) {
      this.dialogRef.close();
    } else {
      this.dialogRef.close({ selectedUrl: this.form().value() });
    }
  }

  private notify(input: string | unknown): void {
    const message =
      typeof input === 'string'
        ? input
        : input instanceof Error
          ? input.message
          : 'Unknown error';
    const containerClass =
      input instanceof Error ? 'container-error' : 'container-primary';
    this.snackBar.open(message, 'OK', {
      duration: 5_000,
      panelClass: ['pos-snack-bar-panel', containerClass],
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }
}
