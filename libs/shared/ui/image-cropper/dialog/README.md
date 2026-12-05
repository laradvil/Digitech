# Image Cropper Dialog Preset

Reusable dialog for selecting, cropping, and exporting an image with the shared `ImageCropper`.

```ts
import { inject } from '@angular/core';
import { Component } from '@angular/core';
import { ImageCropperDialogService } from '@lib/shared-ui-image-cropper/dialog';

@Component({ selector: 'pos-product-editor', standalone: true, template: '' })
export class ProductEditor {
  private readonly cropperDialog = inject(ImageCropperDialogService);

  selectProductImage(file: File): void {
    this.cropperDialog.open({
      dialogTitle: 'Crop product image',
      imageFile: file,
      aspectRatio: 1,
      format: 'webp',
    }).afterClosed().subscribe((result) => {
      if (result) saveImage(result.blob, result);
    });
  }
}
```

The dialog uses a cropper-owned compact header and disables backdrop and Escape dismissal. Users close it with the header close or Cancel action; Apply returns the crop result. Clear releases the selected image and preview and returns to the upload view.

The result contains a `Blob`, dimensions, format, aspect ratio, and shape selection. Press **Enter** on the crop frame to update the result preview. Press **Ctrl+Enter** anywhere in the dialog to apply the current result; if the crop changed, the dialog refreshes the result before applying. The dialog owns and revokes its preview URL; consumers can create their own URL from the returned Blob and revoke it when finished.

The workspace adapts to its available width. Desktop layouts show editor and output side by side; constrained layouts switch between Edit and Result tabs, with Edit selected initially. Cropping is manual: use **Update preview** after framing the image or changing settings, then Apply. The dialog supports drag/drop and file selection, touch editing, aspect presets, shape, format, and a shortcut reference.
