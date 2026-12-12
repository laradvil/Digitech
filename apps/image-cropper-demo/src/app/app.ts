import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ImageCropperDialogService } from '@lib/shared-ui-image-cropper/dialog';

import { ImageCropperPlayground } from './image-cropper-playground';

@Component({
  selector: 'pos-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
  imports: [ImageCropperPlayground, MatButtonModule],
})
export class App {
  private readonly cropperDialog = inject(ImageCropperDialogService);

  protected openDialog(): void {
    this.cropperDialog.open({
      dialogTitle: 'Cropper dialog preset',
      aspectRatio: 1,
      format: 'webp',
    });
  }
}
