import type { CropperPosition, Dimensions } from './cropper-position';

export interface LoadedImage {
  readonly original: {
    readonly objectUrl: string;
    readonly image: HTMLImageElement;
    readonly size: Dimensions;
  };
  readonly transformed: {
    readonly objectUrl: string;
    readonly image: HTMLImageElement;
    readonly size: Dimensions;
  };
  readonly exifTransform: {
    readonly rotate: number;
    readonly flip: boolean;
  };
}

export interface ImageCroppedEvent {
  readonly blob?: Blob | null;
  readonly base64?: string | null;
  readonly objectUrl?: string | null;
  readonly width: number;
  readonly height: number;
  readonly cropperPosition: CropperPosition;
  readonly imagePosition: CropperPosition;
  readonly offsetImagePosition?: CropperPosition;
}
