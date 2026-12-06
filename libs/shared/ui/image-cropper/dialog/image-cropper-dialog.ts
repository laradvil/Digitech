import {
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
// These imports intentionally cross packaged entry points within this library.
import {
  ImageCropper,
  type ImageCroppedEvent,
  type CropperPosition,
  type ImageTransform,
  type OutputFormat,
} from '@lib/shared-ui-image-cropper';

export interface ImageCropperDialogData {
  readonly dialogTitle?: string;
  readonly imageFile?: File | null;
  readonly aspectRatio?: number | null;
  readonly roundCropper?: boolean;
  readonly format?: OutputFormat;
  readonly backgroundColor?: string;
  readonly maxSourceBytes?: number;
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

interface EditorHistoryEntry {
  readonly aspectRatio: number | null;
  readonly roundCropper: boolean;
  readonly format: OutputFormat;
  readonly transform: ImageTransform;
  readonly cropper: CropperPosition;
}

interface AspectRatioChoice {
  readonly label: string;
  readonly ratio: number | null;
}

const ASPECT_RATIOS: readonly AspectRatioChoice[] = [
  { label: 'Free', ratio: null },
  { label: 'Square · 1:1', ratio: 1 },
  { label: 'Portrait · 3:4', ratio: 3 / 4 },
  { label: 'Landscape · 4:3', ratio: 4 / 3 },
  { label: 'Widescreen · 16:9', ratio: 16 / 9 },
];
const OUTPUT_FORMATS: readonly OutputFormat[] = [
  'png',
  'jpeg',
  'webp',
  'bmp',
  'ico',
];

@Component({
  selector: 'pos-image-cropper-dialog',
  templateUrl: './image-cropper-dialog.html',
  styleUrl: './image-cropper-dialog.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    ImageCropper,
    MatButton,
    MatIcon,
    MatIconButton,
    MatFormField,
    MatLabel,
    MatOption,
    MatSelect,
    MatTooltip,
  ],
})
export class ImageCropperDialog {
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  readonly dialogRef = inject(
    MatDialogRef<ImageCropperDialog, ImageCropperDialogResult | null>,
  );
  readonly data = inject<ImageCropperDialogData>(MAT_DIALOG_DATA);
  readonly cropper = viewChild(ImageCropper);
  readonly workspace = viewChild<ElementRef<HTMLElement>>('workspace');

  protected readonly title = this.data.dialogTitle ?? 'Crop image';
  protected readonly currentFile = signal<File | null>(
    this.data.imageFile ?? null,
  );
  protected readonly aspectRatio = signal<number | null>(
    this.data.aspectRatio === undefined ? 1 : this.data.aspectRatio,
  );
  protected readonly roundCropper = signal(this.data.roundCropper ?? false);
  protected readonly format = signal<OutputFormat>(this.data.format ?? 'png');
  protected readonly transform = signal<ImageTransform>({});
  protected readonly history = signal<EditorHistoryEntry[]>([]);
  protected readonly result = signal<ImageCroppedEvent | null>(null);
  protected readonly resultDirty = signal(true);
  protected readonly cropperReady = signal(false);
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly view = signal<ImageCropperDialogView>('edit');
  protected readonly busy = signal(false);
  protected readonly isCompact = signal(false);
  protected readonly aspectRatios = ASPECT_RATIOS;
  protected readonly outputFormats = OUTPUT_FORMATS;
  protected readonly helpDialogData = {
    dialogTitle: 'Cropper shortcuts',
    shortcuts: [
      ['Ctrl + Enter', 'Apply the crop'],
      ['Enter', 'Update the crop result'],
      ['Arrow keys', 'Move the crop frame'],
      ['Shift + Arrow', 'Pan the image'],
      ['Shift + scroll', 'Zoom the image'],
      ['Ctrl + drag', 'Rotate the image'],
      ['Home', 'Reset the crop frame'],
    ],
  };

  private resizeObserver: ResizeObserver | null = null;
  private applyAfterCrop = false;
  protected readonly dragDepth = signal(0);

  constructor() {
    this.dialogRef.disableClose = true;
    this.dialogRef
      .keydownEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.onDialogKeydown(event));
    effect(() => {
      const element = this.workspace()?.nativeElement;
      if (element) this.attachWorkspace(element);
    });
    effect(() => {
      const cropper = this.cropper();
      const busy =
        cropper?.isCropAnimating() === true || cropper?.isCropping() === true;
      this.busy.set(busy);
    });
    this.destroyRef.onDestroy(() => {
      this.resizeObserver?.disconnect();
      this.revokePreviewUrl();
      const result = this.result();
      if (result) this.cropper()?.release(result);
    });
  }

  attachWorkspace(element: HTMLElement): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = new ResizeObserver(([entry]) => {
      if (entry) this.isCompact.set(entry.contentRect.width < 800);
    });
    this.resizeObserver.observe(element);
  }

  onFileInput(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    if (file) this.selectFile(file);
    input.value = '';
  }

  onDragEnter(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth.update((depth) => depth + 1);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth.update((depth) => Math.max(0, depth - 1));
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth.set(0);
    const file = event.dataTransfer?.files[0];
    if (file) this.selectFile(file);
  }

  onCropReady(): void {
    this.cropperReady.set(true);
  }

  markResultDirty(): void {
    this.resultDirty.set(true);
  }

  cropNow(): void {
    this.resultDirty.set(true);
    void this.cropper()?.crop();
  }

  onCrop(result: ImageCroppedEvent): void {
    const previous = this.result();
    this.result.set(result);
    this.revokePreviewUrl();
    const blob = result.blob;
    if (!blob) return;
    this.previewUrl.set(URL.createObjectURL(blob));
    if (previous && previous !== result) this.cropper()?.release(previous);
    this.busy.set(false);
    this.resultDirty.set(false);
    if (this.applyAfterCrop) {
      this.applyAfterCrop = false;
      queueMicrotask(() => this.apply());
    }
  }

  onCropStart(): void {
    this.busy.set(true);
  }

  onCropFailed(): void {
    this.busy.set(false);
    this.applyAfterCrop = false;
  }

  setAspectRatio(value: unknown): void {
    this.recordHistory();
    this.aspectRatio.set(value === 'free' ? null : Number(value));
    this.markResultDirty();
  }

  toggleShape(round: boolean): void {
    if (this.roundCropper() === round) return;
    this.recordHistory();
    this.roundCropper.set(round);
    this.markResultDirty();
  }

  setFormat(value: unknown): void {
    if (!isOutputFormat(value)) return;
    this.recordHistory();
    this.format.set(value);
    this.markResultDirty();
  }

  flipHorizontal(): void {
    this.recordHistory();
    const current = this.transform();
    this.transform.set({ ...current, flipH: !current.flipH });
    this.markResultDirty();
  }

  flipVertical(): void {
    this.recordHistory();
    const current = this.transform();
    this.transform.set({ ...current, flipV: !current.flipV });
    this.markResultDirty();
  }

  resetAdjustments(): void {
    this.recordHistory();
    this.transform.set({});
    this.cropper()?.resetCropper();
    this.markResultDirty();
  }

  undo(): void {
    const entry = this.history().at(-1);
    if (!entry) return;
    this.history.update((items) => items.slice(0, -1));
    this.aspectRatio.set(entry.aspectRatio);
    this.roundCropper.set(entry.roundCropper);
    this.format.set(entry.format);
    this.transform.set(entry.transform);
    this.cropper()?.cropper.set(entry.cropper);
    this.markResultDirty();
  }

  private recordHistory(): void {
    const cropper = this.cropper()?.cropper();
    this.history.update((items) => [
      ...items.slice(-19),
      {
        aspectRatio: this.aspectRatio(),
        roundCropper: this.roundCropper(),
        format: this.format(),
        transform: { ...this.transform() },
        cropper: cropper
          ? { ...cropper }
          : { x1: -100, y1: -100, x2: 10000, y2: 10000 },
      },
    ]);
  }

  clearImage(): void {
    this.releaseCurrentResult();
    this.currentFile.set(null);
    this.view.set('edit');
  }

  cancel(): void {
    this.dialogRef.close(null);
  }

  apply(): void {
    const crop = this.result();
    const blob = crop?.blob;
    if (!blob) return;
    this.dialogRef.close({
      blob,
      width: crop.width,
      height: crop.height,
      format: this.format(),
      aspectRatio: this.aspectRatio(),
      roundCropper: this.roundCropper(),
    });
  }

  onDialogKeydown(event: KeyboardEvent): void {
    if (
      event.key !== 'Enter' ||
      event.isComposing ||
      this.busy() ||
      !this.cropperReady()
    ) {
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      if (this.resultDirty() || !this.result()?.blob) {
        this.applyAfterCrop = true;
        this.cropNow();
      } else {
        this.apply();
      }
      return;
    }

    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (
      target.closest(
        'button, input, select, textarea, [contenteditable="true"], [role="combobox"]',
      ) ||
      target.closest('.pos-ic-frame')
    ) {
      return;
    }
    event.preventDefault();
    this.cropNow();
  }

  showHelp(): void {
    // A lightweight built-in dialog keeps shortcut help discoverable without
    // adding another feature dependency to the cropper library.
    this.dialog.open(CropperShortcutsDialog, {
      width: '360px',
      maxWidth: '92vw',
      autoFocus: 'dialog',
      panelClass: 'pos-ic-dialog-panel',
      backdropClass: 'pos-ic-dialog-backdrop',
      data: this.helpDialogData,
    });
  }

  private selectFile(file: File): void {
    if (!file.type.startsWith('image/')) return;
    this.releaseCurrentResult();
    this.currentFile.set(file);
    this.view.set('edit');
  }

  private releaseCurrentResult(): void {
    const result = this.result();
    if (result) this.cropper()?.release(result);
    this.result.set(null);
    this.revokePreviewUrl();
  }

  private revokePreviewUrl(): void {
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewUrl.set(null);
  }
}

function isOutputFormat(value: unknown): value is OutputFormat {
  return (
    typeof value === 'string' && OUTPUT_FORMATS.includes(value as OutputFormat)
  );
}

interface CropperShortcutsData {
  readonly dialogTitle: string;
  readonly shortcuts: readonly (readonly [string, string])[];
}

@Component({
  selector: 'pos-image-cropper-shortcuts-dialog',
  template: `
    <div class="pos-cropper-shortcuts">
      <div class="pos-cropper-shortcuts__heading">
        <h2 mat-dialog-title>{{ data.dialogTitle }}</h2>
        <button
          matIconButton
          type="button"
          aria-label="Close shortcuts"
          (click)="close()"
        >
          <mat-icon>close</mat-icon>
        </button>
      </div>
      <dl>
        @for (shortcut of data.shortcuts; track shortcut[0]) {
          <div>
            <dt>{{ shortcut[0] }}</dt>
            <dd>{{ shortcut[1] }}</dd>
          </div>
        }
      </dl>
    </div>
  `,
  styles: [
    `
      .pos-cropper-shortcuts {
        padding: 1.25rem;
        color: var(--pos-ic-dialog-text, #f4f6fb);
      }
      .pos-cropper-shortcuts__heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }
      .pos-cropper-shortcuts h2 {
        margin: 0;
        font-size: 1.125rem;
        font-weight: 700;
      }
      .pos-cropper-shortcuts dl {
        display: grid;
        gap: 0.75rem;
        margin: 1rem 0 0;
      }
      .pos-cropper-shortcuts dl div {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        border-bottom: 1px solid var(--pos-ic-dialog-border, #394151);
        padding-bottom: 0.5rem;
      }
      .pos-cropper-shortcuts dt {
        font-weight: 600;
      }
      .pos-cropper-shortcuts dd {
        margin: 0;
        color: var(--pos-ic-dialog-muted, #b8c0ce);
        text-align: right;
      }
    `,
  ],
  imports: [MatIcon, MatIconButton],
})
class CropperShortcutsDialog {
  readonly data = inject<CropperShortcutsData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<CropperShortcutsDialog>);

  close(): void {
    this.ref.close();
  }
}
