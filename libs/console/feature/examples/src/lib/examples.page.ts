import { Component } from '@angular/core';
import { ImageCropperPlayground } from '@lib/shared-ui-image-cropper/examples';

@Component({
  selector: 'pos-console-feature-examples',
  templateUrl: './examples.page.html',
  styleUrl: './examples.page.css',
  imports: [ImageCropperPlayground],
})
export class ExamplesPage {}
