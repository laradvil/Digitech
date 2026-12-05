import { Component, inject, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { NotificationService } from '@lib/console-core';
import type {
  ImagePickerDialogData,
  ImagePickerDialogResult,
} from '@lib/console-domain';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { ImageSelectInput } from '@lib/console-ui-image-select-input';
import { ImageUploadInput, ImageUploadOptions } from '@lib/shared-domain';
import { StringUtil } from '@lib/shared-utils';

@Component({
  selector: 'pos-console-feature-image-picker-dialog',
  templateUrl: './image-picker-dialog.html',
  styleUrl: './image-picker-dialog.css',
  imports: [ImageSelectInput, DialogShell, MatIcon, MatButtonModule],
})
export class ImagePickerDialog {
  readonly data = inject<ImagePickerDialogData>(MAT_DIALOG_DATA);
  readonly images = signal([...this.data.images]);
  readonly selectedPath = signal(
    this.data.selectedImagePath || this.data.selectedUrl,
  );
  private readonly notify = inject(NotificationService);
  readonly dialogRef =
    inject<MatDialogRef<ImagePickerDialog, ImagePickerDialogResult>>(
      MatDialogRef,
    );
  readonly formModel = signal<string>(this.data.selectedUrl ?? '');
  readonly form = form(this.formModel);

  onAddImage = async (url: string) => {
    try {
      const label = `${this.title()}-${StringUtil.randomInRange(3)}`;
      const image = await this.data.addImage(url, label);
      this.images.update((images) => [image, ...images]);
      this.notify.success('Image added!');
    } catch (e) {
      this.notify.error(e);
    }
  };

  onRemoveImage = async (url: string) => {
    try {
      await this.data.removeImage(url);
      this.images.update((images) =>
        images.filter((image) => image.url?.trim() !== url.trim()),
      );
      if (this.form().value() === url) {
        this.form().value.set('');
        this.selectedPath.set('');
      }
      this.notify.success('Image removed!');
    } catch (e) {
      this.notify.error(e);
    }
  };

  protected readonly onUploadImage = async (
    input: ImageUploadInput,
    options?: ImageUploadOptions,
  ): Promise<void> => {
    try {
      const label = `${this.title()}-${StringUtil.randomInRange(3)}`;
      const image = await this.data.uploadImage(input, label, options);
      this.images.update((images) => [image, ...images]);
      this.form().value.set(image.url ?? '');
      this.selectedPath.set(image.imagePath ?? image.url ?? '');
      this.notify.success('Image uploaded!');
    } catch (e) {
      this.notify.error(e);
      throw e;
    }
  };

  title(): string {
    return this.data.title ?? 'Image Picker';
  }

  close(withData = false): void {
    if (!withData) {
      this.dialogRef.close();
    } else {
      this.dialogRef.close({
        selectedImagePath: this.selectedPath(),
        selectedUrl: this.form().value(),
      });
    }
  }
}
