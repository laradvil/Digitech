import {
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { ThemeService } from '@lib/console-core';
import { PageHeader } from '@lib/shared-ui';
import {
  ImageCropper,
  OutputFormatSchema,
  type CropperTheme,
  type ImageCroppedEvent,
  type ImageTransform,
  type OutputFormat,
} from '@lib/shared-ui-image-cropper';

interface AspectChoice {
  readonly label: string;
  readonly value: string;
}

interface AccentChoice {
  readonly label: string;
  readonly color: string;
}

@Component({
  selector: 'pos-console-feature-examples',
  templateUrl: './examples.page.html',
  styleUrl: './examples.page.css',
  imports: [ImageCropper, MatIcon, PageHeader],
})
export class ExamplesPage {
  private readonly themeService = inject(ThemeService);
  protected readonly cropper = viewChild(ImageCropper);
  private previousResult: ImageCroppedEvent | null = null;

  protected readonly file = signal<File | null>(null);
  protected readonly remoteUrlDraft = signal('');
  protected readonly activeRemoteUrl = signal<string | null>(null);
  protected readonly inputError = signal<string | null>(null);
  protected readonly result = signal<ImageCroppedEvent | null>(null);
  protected readonly isDraggingFile = signal(false);

  protected readonly followConsoleAppearance = signal(true);
  protected readonly localTheme = signal<CropperTheme>('dark');
  protected readonly localAccent = signal('#22d3ee');
  protected readonly useHostOverrides = signal(false);
  protected readonly hostSurface = signal('#101722');
  protected readonly hostFrameColor = signal('#f0abfc');

  protected readonly theme = computed<CropperTheme>(() =>
    this.followConsoleAppearance() ? this.themeService.mode() : this.localTheme(),
  );
  protected readonly accent = computed(() => {
    if (!this.followConsoleAppearance()) return this.localAccent();
    const pair = this.themeService.effectiveAccentSeeds().kaya;
    return pair?.[this.themeService.resolved()] ??
      (this.themeService.isDarkMode() ? '#22d3ee' : '#0284c7');
  });
  protected readonly hostFrameBorder = computed(
    () => `2px solid ${this.hostFrameColor()}`,
  );

  protected readonly aspectChoices: readonly AspectChoice[] = [
    { label: 'Square · 1:1', value: '1' },
    { label: 'Portrait · 4:3', value: `${4 / 3}` },
    { label: 'Landscape · 16:9', value: `${16 / 9}` },
    { label: 'Free crop', value: 'free' },
  ];
  protected readonly accentChoices: readonly AccentChoice[] = [
    { label: 'Cyan', color: '#22d3ee' },
    { label: 'Violet', color: '#a78bfa' },
    { label: 'Coral', color: '#fb7185' },
    { label: 'Lime', color: '#a3e635' },
  ];
  protected readonly outputFormats: readonly OutputFormat[] = [
    'png',
    'jpeg',
    'webp',
    'bmp',
    'ico',
  ];

  protected readonly aspectRatio = signal(1);
  protected readonly maintainAspectRatio = signal(true);
  protected readonly allowMoveImage = signal(false);
  protected readonly roundCropper = signal(false);
  protected readonly outputFormat = signal<OutputFormat>('png');
  protected readonly imageQuality = signal(92);
  protected readonly maxSourceBytes = signal(3 * 1024 * 1024);
  protected readonly wheelZoomEnabled = signal(true);
  protected readonly shutterSoundEnabled = signal(true);
  protected readonly transform = signal<ImageTransform>({
    scale: 1,
    rotate: 0,
    flipH: false,
    flipV: false,
  });
  protected readonly sourceName = computed(
    () => this.file()?.name ?? this.activeRemoteUrl() ?? 'No image selected',
  );
  protected readonly selectedAspect = computed(() =>
    this.maintainAspectRatio() ? String(this.aspectRatio()) : 'free',
  );
  protected readonly resultSize = computed(() => {
    const blob = this.result()?.blob;
    if (!blob) return '—';
    if (blob.size < 1024) return `${blob.size} B`;
    if (blob.size < 1024 * 1024) return `${(blob.size / 1024).toFixed(1)} KB`;
    return `${(blob.size / (1024 * 1024)).toFixed(2)} MB`;
  });

  protected onFileSelected(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    const file = event.target.files?.item(0);
    if (file) this.setFile(file);
    event.target.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingFile.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    if (event.currentTarget === event.target) this.isDraggingFile.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingFile.set(false);
    const file = event.dataTransfer?.files.item(0);
    if (file) this.setFile(file);
  }

  protected onRemoteUrlInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.remoteUrlDraft.set(event.target.value);
    }
  }

  protected loadRemoteUrl(): void {
    try {
      const url = new URL(this.remoteUrlDraft().trim());
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new TypeError('Use an HTTP or HTTPS image URL.');
      }
      this.clearPreviousResult();
      this.inputError.set(null);
      this.file.set(null);
      this.activeRemoteUrl.set(url.toString());
    } catch (error) {
      this.inputError.set(
        error instanceof TypeError && error.message.startsWith('Use ')
          ? error.message
          : 'Enter a valid HTTP or HTTPS image URL.',
      );
    }
  }

  protected onAspectChange(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const value = event.target.value;
    if (value === 'free') {
      this.maintainAspectRatio.set(false);
      return;
    }
    const ratio = Number(value);
    if (Number.isFinite(ratio) && ratio > 0) {
      this.aspectRatio.set(ratio);
      this.maintainAspectRatio.set(true);
    }
  }

  protected onScaleChange(event: Event): void {
    const value = readNumberInput(event);
    if (value === null) return;
    this.transform.update((current) => ({ ...current, scale: value }));
  }

  protected onRotationChange(event: Event): void {
    const value = readNumberInput(event);
    if (value === null) return;
    this.transform.update((current) => ({ ...current, rotate: value }));
  }

  protected onFormatChange(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const parsedFormat = OutputFormatSchema.safeParse(event.target.value);
    if (parsedFormat.success) {
      this.outputFormat.set(parsedFormat.data);
      this.clearPreviousResult();
    }
  }

  protected onImageQualityChange(event: Event): void {
    const value = readNumberInput(event);
    if (value !== null) this.imageQuality.set(value);
  }

  protected onMaxSourceSizeChange(event: Event): void {
    const megabytes = readNumberInput(event);
    if (megabytes !== null && megabytes > 0) {
      this.maxSourceBytes.set(Math.round(megabytes * 1024 * 1024));
    }
  }

  protected setWheelZoom(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.wheelZoomEnabled.set(event.target.checked);
  }

  protected setShutterSound(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.shutterSoundEnabled.set(event.target.checked);
    }
  }

  protected resetImageState(): void {
    this.clearPreviousResult();
    this.aspectRatio.set(1);
    this.maintainAspectRatio.set(true);
    this.allowMoveImage.set(false);
    this.roundCropper.set(false);
    this.outputFormat.set('png');
    this.imageQuality.set(92);
    this.maxSourceBytes.set(3 * 1024 * 1024);
    this.transform.set({ scale: 1, rotate: 0, flipH: false, flipV: false });
    this.wheelZoomEnabled.set(true);
    this.shutterSoundEnabled.set(true);
    this.cropper()?.resetCropper();
  }

  protected setLocalTheme(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const value = event.target.value;
    if (value === 'light' || value === 'dark' || value === 'system') {
      this.localTheme.set(value);
    }
  }

  protected setFollowConsoleAppearance(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.followConsoleAppearance.set(event.target.checked);
    }
  }

  protected setUseHostOverrides(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.useHostOverrides.set(event.target.checked);
    }
  }

  protected setRoundCropper(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.roundCropper.set(event.target.checked);
    }
  }

  protected setAllowMoveImage(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.allowMoveImage.set(event.target.checked);
    }
  }

  protected toggleFlipH(): void {
    this.transform.update((current) => ({ ...current, flipH: !current.flipH }));
  }

  protected toggleFlipV(): void {
    this.transform.update((current) => ({ ...current, flipV: !current.flipV }));
  }

  protected setLocalAccent(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.localAccent.set(event.target.value);
    }
  }

  protected setHostSurface(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.hostSurface.set(event.target.value);
    }
  }

  protected setHostFrameColor(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.hostFrameColor.set(event.target.value);
    }
  }

  protected cropImage(): void {
    void this.cropper()?.crop();
  }

  protected onCropResult(result: ImageCroppedEvent): void {
    this.clearPreviousResult();
    this.previousResult = result;
    this.result.set(result);
  }

  protected clearSource(): void {
    this.clearPreviousResult();
    this.file.set(null);
    this.activeRemoteUrl.set(null);
    this.inputError.set(null);
    this.transform.set({ scale: 1, rotate: 0, flipH: false, flipV: false });
  }

  private setFile(file: File): void {
    if (!file.type.startsWith('image/')) {
      this.inputError.set('Choose an image file.');
      return;
    }
    this.clearPreviousResult();
    this.inputError.set(null);
    this.activeRemoteUrl.set(null);
    this.file.set(file);
    this.transform.set({ scale: 1, rotate: 0, flipH: false, flipV: false });
  }

  private clearPreviousResult(): void {
    if (this.previousResult) this.cropper()?.release(this.previousResult);
    this.previousResult = null;
    this.result.set(null);
  }
}

function readNumberInput(event: Event): number | null {
  if (!(event.target instanceof HTMLInputElement)) return null;
  const value = Number(event.target.value);
  return Number.isFinite(value) ? value : null;
}
