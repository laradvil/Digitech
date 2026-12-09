import { Directive, input } from '@angular/core';

export type PosTone = 'kaya' | 'sange' | 'yasha' | 'radiance' | 'dagon';
export type PosToneVariant = 'soft' | 'solid' | 'outline';

/**
 * Sets semantic `--pos-tone*` CSS custom properties on the host element so
 * badges, alerts, icons, and cards style uniformly against the active theme
 * and runtime custom accents without string-interpolated class names.
 */
@Directive({
  selector: '[posTone]',
  host: {
    '[style.--pos-tone]': '`var(--pos-sys-${posTone()})`',
    '[style.--pos-on-tone]': '`var(--pos-sys-on-${posTone()})`',
    '[style.--pos-tone-container]': '`var(--pos-sys-${posTone()}-container)`',
    '[style.--pos-on-tone-container]':
      '`var(--pos-sys-on-${posTone()}-container)`',
    '[style.--pos-tone-border]': '`var(--pos-sys-${posTone()}-border)`',
    '[style.--pos-tone-glow]': '`var(--pos-sys-${posTone()}-glow)`',
    '[class.pos-tone-soft]': "posToneVariant() === 'soft'",
    '[class.pos-tone-solid]': "posToneVariant() === 'solid'",
    '[class.pos-tone-outline]': "posToneVariant() === 'outline'",
  },
})
export class PosToneDirective {
  readonly posTone = input<PosTone>('kaya');
  readonly posToneVariant = input<PosToneVariant | null>(null);
}
