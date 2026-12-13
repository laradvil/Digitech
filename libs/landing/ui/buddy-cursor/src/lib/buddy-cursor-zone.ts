import {
  Directive,
  HostBinding,
  HostListener,
  inject,
  input,
} from '@angular/core';

import {
  BuddyCursorConfig,
  BuddyCursorConfigSchema,
} from './buddy-cursor-schema';
import { BuddyCursorService } from './buddy-cursor.service';

@Directive({ selector: '[uiBuddyCursorZone]' })
export class UiBuddyCursorZone {
  readonly #cursor = inject(BuddyCursorService);
  readonly uiBuddyCursorZone = input<BuddyCursorConfig, BuddyCursorConfig | ''>(
    {
      label: '👀',
      variant: 'emoji',
      color: '#38BDF8',
      textColor: '#000000',
    },
    {
      transform: (value) =>
        value === ''
          ? {
              variant: 'emoji',
              label: '👀',
              color: '#38BDF8',
              textColor: '#000000',
            }
          : value,
    },
  );

  @HostBinding('style.cursor')
  protected get pointerStyle(): string {
    return this.#cursor.cursor() ? 'none' : '';
  }

  @HostListener('pointerenter', ['$event'])
  onEnter(event: PointerEvent): void {
    if (!this.isEnabled(event)) return;
    const config = BuddyCursorConfigSchema.safeParse(this.uiBuddyCursorZone());
    if (!config.success) return;
    this.#cursor.setCursor(config.data);
    this.#cursor.move(event.clientX, event.clientY);
  }

  @HostListener('pointermove', ['$event'])
  onMove(event: PointerEvent): void {
    if (this.#cursor.cursor()) this.#cursor.move(event.clientX, event.clientY);
  }

  @HostListener('pointerleave')
  onLeave(): void {
    this.#cursor.setCursor(null);
  }

  private isEnabled(event: PointerEvent): boolean {
    return (
      event.pointerType === 'mouse' &&
      window.matchMedia(
        '(pointer: fine) and (prefers-reduced-motion: no-preference)',
      ).matches
    );
  }
}
