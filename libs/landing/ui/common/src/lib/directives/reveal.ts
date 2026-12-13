import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  numberAttribute,
  signal,
} from '@angular/core';

/**
 * Triggers `[data-revealed='true']` once the host element enters the viewport.
 * Honors `prefers-reduced-motion: reduce` by revealing immediately.
 */
@Directive({
  selector: '[uiReveal]',
  host: {
    'data-landing-reveal': 'true',
    '[attr.data-revealed]': 'revealed() ? "true" : null',
    '[style.--ui-reveal-delay]': '`${uiRevealDelay()}ms`',
  },
})
export class UiReveal {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly uiRevealDelay = input(0, { transform: numberAttribute });
  readonly uiRevealThreshold = input(0.15, { transform: numberAttribute });
  protected readonly revealed = signal(false);

  constructor() {
    afterNextRender(() => {
      const win = this.doc.defaultView;
      const reducedMotion =
        win?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false;
      if (reducedMotion || typeof IntersectionObserver === 'undefined') {
        this.revealed.set(true);
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              this.revealed.set(true);
              observer.disconnect();
              break;
            }
          }
        },
        { threshold: this.uiRevealThreshold() },
      );
      observer.observe(this.host.nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
