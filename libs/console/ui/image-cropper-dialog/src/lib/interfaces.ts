import { OutputFormat, ResizeDirection } from '@lib/shared-ui-image-cropper';

export interface ImageCropperDialogTranslations {
  readonly dialog: string;
  readonly cropImage: string;
  readonly instructions: string;
  readonly editingActions: string;
  readonly cropShape: string;
  readonly rectangular: string;
  readonly rounded: string;
  readonly aspectRatio: string;
  readonly format: string;
  readonly undo: string;
  readonly reset: string;
  readonly flipHorizontal: string;
  readonly flipVertical: string;
  readonly shortcuts: string;
  readonly updatePreview: string;
  readonly clearImage: string;
  readonly close: string;
  readonly workspace: string;
  readonly views: string;
  readonly edit: string;
  readonly result: string;
  readonly editor: string;
  readonly resultPreview: string;
  readonly emptyResult: string;
  readonly chooseImage: string;
  readonly dropHint: string;
  readonly selectImage: string;
  readonly cancel: string;
  readonly apply: string;
  readonly free: string;
  readonly square: string;
  readonly portrait: string;
  readonly landscape: string;
  readonly widescreen: string;
  readonly closeShortcuts: string;
  readonly shortcutsTitle: string;
  readonly applyCropShortcut: string;
  readonly updateResultShortcut: string;
  readonly moveFrameShortcut: string;
  readonly panImageShortcut: string;
  readonly zoomImageShortcut: string;
  readonly rotateImageShortcut: string;
  readonly resetFrameShortcut: string;
  readonly cropFrameLabel: string;
  readonly cropFrameInstructions: string;
  readonly loadingImage: string;
  readonly maximumFileSize: string;
  readonly resizeHandles: Readonly<Record<ResizeDirection, string>>;
}

export interface ImageCropperDialogData {
  readonly dialogTitle?: string;
  readonly imageFile?: File | null;
  readonly aspectRatio?: number | null;
  readonly roundCropper?: boolean;
  readonly format?: OutputFormat;
  readonly backgroundColor?: string;
  readonly maxSourceBytes?: number;
  readonly translations?: Partial<ImageCropperDialogTranslations>;
}

export interface ImageCropperDialogResult {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
  readonly format: OutputFormat;
  readonly aspectRatio: number | null;
  readonly roundCropper: boolean;
}

export type ImageCropperDialogView = 'edit' | 'result';
