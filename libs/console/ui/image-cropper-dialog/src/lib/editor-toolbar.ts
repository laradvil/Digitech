import { Component, input, output } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { OutputFormat } from '@lib/shared-ui-image-cropper';

import { ImageCropperDialogTranslations } from './interfaces';

export interface AspectRatioChoice {
  readonly label: string;
  readonly ratio: number | null;
}

@Component({
  selector: 'pos-image-cropper-editor-toolbar',
  standalone: true,
  imports: [
    MatButton,
    MatIcon,
    MatIconButton,
    MatFormField,
    MatLabel,
    MatOption,
    MatSelect,
    MatTooltip,
  ],
  templateUrl: './editor-toolbar.html',
  styleUrl: './editor-toolbar.css',
})
export class EditorToolbar {
  readonly labels = input.required<ImageCropperDialogTranslations>();
  readonly aspectRatio = input.required<number | null>();
  readonly roundCropper = input.required<boolean>();
  readonly format = input.required<OutputFormat>();
  readonly aspectRatios = input.required<readonly AspectRatioChoice[]>();
  readonly outputFormats = input.required<readonly OutputFormat[]>();
  readonly historyLength = input.required<number>();
  readonly busy = input.required<boolean>();
  readonly cropperReady = input.required<boolean>();
  readonly aspectRatioChange = output<unknown>();
  readonly shapeChange = output<boolean>();
  readonly formatChange = output<unknown>();
  readonly undoStep = output<void>();
  readonly resetCropper = output<void>();
  readonly flipHorizontal = output<void>();
  readonly flipVertical = output<void>();
  readonly clearImage = output<void>();
  readonly showHelp = output<void>();
  readonly updatePreview = output<void>();
}
