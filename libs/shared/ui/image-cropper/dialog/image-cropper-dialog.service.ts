import { Injectable, inject } from '@angular/core';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import {
  ImageCropperDialog,
  type ImageCropperDialogData,
  type ImageCropperDialogResult,
} from './image-cropper-dialog';

/** Opens the reusable image crop flow with safe, explicit dismissal behavior. */
@Injectable({ providedIn: 'root' })
export class ImageCropperDialogService {
  private readonly dialog = inject(MatDialog);

  open(
    data: ImageCropperDialogData = {},
  ): MatDialogRef<ImageCropperDialog, ImageCropperDialogResult | null> {
    return this.dialog.open<
      ImageCropperDialog,
      ImageCropperDialogData,
      ImageCropperDialogResult | null
    >(ImageCropperDialog, {
      width: '1120px',
      maxWidth: '96vw',
      maxHeight: '94dvh',
      autoFocus: 'dialog',
      restoreFocus: true,
      disableClose: true,
      panelClass: 'pos-ic-dialog-panel',
      backdropClass: 'pos-ic-dialog-backdrop',
      data,
    });
  }
}
