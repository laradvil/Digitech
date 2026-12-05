import { Clipboard } from '@angular/cdk/clipboard';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  model,
  output,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import {
  SingleInputDialog,
  SingleInputDialogData,
} from '@lib/console-ui-single-input-dialog';
import {
  DEFAULT_IMAGE_EDITOR_CONFIG,
  ImageEditorConfig,
  ImagePreset,
  ImageUploadInput,
  ImageUploadOptions,
} from '@lib/shared-domain';
import { debounceTime, fromEvent } from 'rxjs';

import { ImageUploadControl } from './image-upload-control';

@Component({
  selector: 'pos-console-ui-image-select-input',
  templateUrl: './image-select-input.html',
  styleUrl: './image-select-input.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    MatButton,
    MatIcon,
    MatIconButton,
    MatTooltip,
    MatFormFieldModule,
    MatInputModule,
    MatTooltip,
    ImageUploadControl,
  ],
})
export class ImageSelectInput implements AfterViewInit {
  #dref = inject(DestroyRef);
  protected readonly snackbar = inject(MatSnackBar);
  protected readonly clipboard = inject(Clipboard);
  protected readonly dialog = inject(MatDialog);
  readonly options = model.required<ImagePreset[]>();
  readonly selectedUrl = model<string>('');
  readonly selectedPath = model<string>('');
  readonly editorConfig =
    input<ImageEditorConfig>(DEFAULT_IMAGE_EDITOR_CONFIG);
  protected readonly selectedDistinct = output<string>();
  readonly uploadImage =
    input.required<
      (image: ImageUploadInput, options?: ImageUploadOptions) => Promise<void>
    >();

  readonly remove = output<string>();
  readonly add = output<string>();

  x = 1;

  private onAddSubmit(newUrl: string): void {
    this.add.emit(newUrl);
  }

  private onConfirmRemoval(url: string): void {
    this.remove.emit(url);
  }

  protected selectPreset(preset: ImagePreset): void {
    this.selectedPath.set(preset.imagePath ?? preset.url ?? '');
    this.selectedUrl.set(preset.url ?? '');
  }

  protected clearSelection(): void {
    this.selectedPath.set('');
    this.selectedUrl.set('');
  }

  onAdd(): void {
    const ref = this.dialog.open<
      SingleInputDialog,
      SingleInputDialogData,
      string | null
    >(SingleInputDialog, {
      width: '560px',
      maxWidth: '94vw',
      panelClass: 'pos-cyber-dialog',
      data: {
        title: 'Add Category Image',
        subtitle: "Paste image's url in the input bellow.",
        label: 'Category Image Url',
        placeholder: 'e.g. https://picsum.photos/320?random=1',
        initialValue: `https://picsum.photos/320?random=${++this.x}`,
        prefixIcon: 'image',
        hint: 'SHOULD BE A VALID URL',
        confirmText: 'Save Image',
        maxLength: 100,
        required: true,
      },
    });
    ref.afterClosed().subscribe((result) => {
      if (result) {
        this.onAddSubmit(result);
      }
    });
  }

  onRemove(url: string): void {
    const data: ConfirmDialogData = {
      title: 'Confirm Removal',
      subtitle: 'PRODUCT CATEGORY IMAGE',
      message:
        "Are you sure to remove this product category's image? This action can't be undone, proceed with caution.",
      confirmText: 'Yes, absolutely!',
      cancelText: 'Nah, Abort!',
      icon: 'delete',
      tone: 'danger',
      telemetryCode: 'Admin/Owner required',
    };
    const ref = this.dialog.open<
      ConfirmationDialog,
      ConfirmDialogData,
      boolean
    >(ConfirmationDialog, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      data,
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.onConfirmRemoval(url);
      }
    });
  }

  private copyUrl(url: string): void {
    this.clipboard.copy(url);
    this.notify('URL Copied');
  }

  private notify(message: string): void {
    this.snackbar.open(message, 'OK', {
      duration: 2600,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }

  @ViewChild('urlInputView', { read: ElementRef })
  readonly urlInputView!: ElementRef<HTMLElement>;

  ngAfterViewInit(): void {
    fromEvent(this.urlInputView.nativeElement, 'click')
      .pipe(debounceTime(300), takeUntilDestroyed(this.#dref))
      .subscribe({
        next: () => {
          const url = this.selectedUrl();
          if (url) {
            this.copyUrl(url);
          }
        },
      });
  }

  constructor() {
    this.selectedUrl.subscribe((v) => {
      this.selectedDistinct.emit(v);
    });
  }
}
