import {
  Directive,
  HostBinding,
  HostListener,
  inject,
  input,
} from '@angular/core';
import {
  LandingCursorConfig,
  LandingCursorConfigSchema,
} from '@lib/landing-domain';

import { LandingCursorService } from '../services/landing-cursor.service';

@Directive({ selector: '[posCursorZone]' })
export class LandingCursorZoneDirective {
  readonly posCursorZone = input<LandingCursorConfig, LandingCursorConfig | ''>(
    {
      variant: 'emoji',
      label: '👀',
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
  private readonly cursor = inject(LandingCursorService);

  @HostBinding('style.cursor')
  protected get pointerStyle(): string {
    return this.cursor.cursor() ? 'none' : '';
  }

  @HostListener('pointerenter', ['$event'])
  onEnter(event: PointerEvent): void {
    if (!this.isEnabled(event)) return;
    const config = LandingCursorConfigSchema.safeParse(this.posCursorZone());
    if (!config.success) return;
    this.cursor.setCursor(config.data);
    this.cursor.move(event.clientX, event.clientY);
  }

  @HostListener('pointermove', ['$event'])
  onMove(event: PointerEvent): void {
    if (this.cursor.cursor()) this.cursor.move(event.clientX, event.clientY);
  }

  @HostListener('pointerleave')
  onLeave(): void {
    this.cursor.setCursor(null);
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
