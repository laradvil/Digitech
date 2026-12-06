import { Clipboard } from '@angular/cdk/clipboard';
import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import type { ImagePreset } from '@lib/shared-domain';

@Component({
  selector: 'pos-console-ui-image-select-input',
  templateUrl: './image-select-input.html',
  styleUrl: './image-select-input.css',
  imports: [DatePipe, MatIcon, MatIconButton, MatTooltip],
})
export class ImageSelectInput {
  private readonly router = inject(Router);
  private readonly clipboard = inject(Clipboard);
  private readonly snackBar = inject(MatSnackBar);
  readonly options = input.required<readonly ImagePreset[]>();
  readonly selectedUrl = model<string>('');
  readonly selectedPath = model<string>('');
  readonly selectedDistinct = output<string>();
  protected readonly previewUrl = computed(
    () =>
      this.selectedUrl() ||
      this.options().find((image) => image.imagePath === this.selectedPath())
        ?.url ||
      '',
  );
  protected readonly selectedImage = computed(
    () =>
      this.options().find(
        (image) =>
          (image.imagePath && image.imagePath === this.selectedPath()) ||
          (image.url && image.url === this.selectedUrl()),
      ) ?? null,
  );
  protected readonly imageReference = computed(
    () =>
      this.selectedImage()?.url ||
      this.selectedUrl() ||
      this.selectedImage()?.imagePath ||
      this.selectedPath() ||
      '',
  );

  protected selectPreset(preset: ImagePreset): void {
    const url = preset.url ?? '';
    const path = preset.imagePath ?? url;
    const changed = this.selectedUrl() !== url || this.selectedPath() !== path;
    this.selectedPath.set(path);
    this.selectedUrl.set(url);
    if (changed) this.selectedDistinct.emit(url);
  }

  protected clearSelection(): void {
    const changed = Boolean(this.selectedUrl() || this.selectedPath());
    this.selectedPath.set('');
    this.selectedUrl.set('');
    if (changed) this.selectedDistinct.emit('');
  }

  protected imageLabel(preset: ImagePreset): string {
    return preset.label ?? 'Image';
  }

  protected copyImageUrl(): void {
    const url = this.imageReference();
    if (!url || !this.clipboard.copy(url)) return;
    this.snackBar.open('Image URL copied', 'OK', { duration: 1800 });
  }
}
