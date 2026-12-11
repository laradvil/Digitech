import { Service, inject } from '@angular/core';
import {
  MatDialog,
  MatDialogConfig,
  type MatDialogRef,
} from '@angular/material/dialog';

import type { Dialog } from './dialog';
import type {
  ImageCropperDialogData,
  ImageCropperDialogResult,
} from './interfaces';

const DEFAULT_CONFIG: MatDialogConfig<ImageCropperDialogData> | undefined = {
  backdropClass: 'pos-ic-dialog-backdrop',
  panelClass: 'pos-ic-dialog-panel',
  width: '1120px',
  maxWidth: '96vw',
  maxHeight: '94dvh',
  autoFocus: 'dialog',
  restoreFocus: true,
  disableClose: true,
};

@Service()
export class ImageCropperDialog {
  private readonly dialog = inject(MatDialog);

  async open(
    config: MatDialogConfig<ImageCropperDialogData> | undefined,
  ): Promise<MatDialogRef<Dialog, ImageCropperDialogResult | null>> {
    const dialog = (await import('./dialog')).Dialog;
    const ref = this.dialog.open<
      Dialog,
      ImageCropperDialogData,
      ImageCropperDialogResult | null
    >(dialog, {
      ...DEFAULT_CONFIG,
      data: {
        ...(config?.data ?? {}),
      },
    });
    return ref;
  }
}
