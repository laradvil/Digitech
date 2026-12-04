import { Service, inject } from '@angular/core';
import {
  MatSnackBar,
  MatSnackBarHorizontalPosition,
  MatSnackBarRef,
  MatSnackBarVerticalPosition,
  TextOnlySnackBar,
} from '@angular/material/snack-bar';

export type NotificationTone =
  | 'primary'
  | 'kaya'
  | 'sange'
  | 'yasha'
  | 'radiance'
  | 'dagon';

export interface NotificationOptions {
  readonly action?: string;
  readonly duration?: number;
  readonly tone?: NotificationTone;
  readonly horizontalPosition?: MatSnackBarHorizontalPosition;
  readonly verticalPosition?: MatSnackBarVerticalPosition;
}

const DEFAULT_DURATION_MS = 4_000;
const ERROR_DURATION_MS = 5_000;

function extractErrorMessage(input: unknown): string {
  if (typeof input === 'string' && input.trim().length > 0) {
    return input;
  }
  if (input instanceof Error && input.message.trim().length > 0) {
    return input.message;
  }
  if (
    input &&
    typeof input === 'object' &&
    'message' in input &&
    typeof (input as { message: unknown }).message === 'string'
  ) {
    return (input as { message: string }).message;
  }
  return 'Unexpected error';
}

/**
 * Centralized snackbar notification service mapped to semantic cyber accents
 * (`kaya`, `sange`, `yasha`, `radiance`, `dagon`) defined in `overlays.css`.
 */
@Service()
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  show(
    message: string,
    options: NotificationOptions = {},
  ): MatSnackBarRef<TextOnlySnackBar> {
    const tone = options.tone ?? 'primary';
    return this.snackBar.open(message, options.action ?? 'OK', {
      duration: options.duration ?? DEFAULT_DURATION_MS,
      panelClass: ['pos-snack-bar-panel', `container-${tone}`],
      horizontalPosition: options.horizontalPosition ?? 'center',
      verticalPosition: options.verticalPosition ?? 'bottom',
    });
  }

  /** Info / telemetry toast (`kaya`). */
  info(
    message: string,
    options: Omit<NotificationOptions, 'tone'> = {},
  ): MatSnackBarRef<TextOnlySnackBar> {
    return this.show(message, { ...options, tone: 'kaya' });
  }

  /** Warm secondary highlight toast (`sange`). */
  accent(
    message: string,
    options: Omit<NotificationOptions, 'tone'> = {},
  ): MatSnackBarRef<TextOnlySnackBar> {
    return this.show(message, { ...options, tone: 'sange' });
  }

  /** Success / active confirmation toast (`yasha`). */
  success(
    message: string,
    options: Omit<NotificationOptions, 'tone'> = {},
  ): MatSnackBarRef<TextOnlySnackBar> {
    return this.show(message, { ...options, tone: 'yasha' });
  }

  /** Warning / caution toast (`radiance`). */
  warning(
    message: string,
    options: Omit<NotificationOptions, 'tone'> = {},
  ): MatSnackBarRef<TextOnlySnackBar> {
    return this.show(message, { ...options, tone: 'radiance' });
  }

  /** Error / destructive failure toast (`dagon`). */
  error(
    errorOrMessage: unknown,
    options: Omit<NotificationOptions, 'tone'> = {},
  ): MatSnackBarRef<TextOnlySnackBar> {
    return this.show(extractErrorMessage(errorOrMessage), {
      duration: options.duration ?? ERROR_DURATION_MS,
      ...options,
      tone: 'dagon',
    });
  }

  /** Convenience helper for migrating `notify(string | unknown)` call sites. */
  notify(
    input: unknown,
    options: NotificationOptions = {},
  ): MatSnackBarRef<TextOnlySnackBar> {
    if (input instanceof Error) {
      return this.error(input, options);
    }
    return this.show(extractErrorMessage(input), options);
  }

  dismiss(): void {
    this.snackBar.dismiss();
  }
}
