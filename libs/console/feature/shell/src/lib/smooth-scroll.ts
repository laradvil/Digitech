import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { SmoothScrollPreferenceService } from '@lib/console-core';
import Lenis from 'lenis';

import { ScrollViewport } from './scroll-viewport';

/**
 * Optional Lenis-based inertial scrolling for a fixed-height scroll container.
 *
 * The shell hides the native scrollbar (see shell.css), so smooth scrolling
 * keeps the content feeling responsive without bringing back a layout gutter
 * that would shift the UI between routes. The UI/UX preference controls whether
 * Lenis is attached; native scrolling remains available when disabled.
 */
@Directive({
  selector: '[posSmoothScroll]',
})
export class SmoothScroll {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly viewport = inject(ScrollViewport);
  private readonly preference = inject(SmoothScrollPreferenceService);
  private readonly content = signal<HTMLElement | null>(null);

  constructor() {
    afterNextRender(() => {
      const content = this.host.nativeElement.firstElementChild;
      if (!(content instanceof HTMLElement)) return;
      this.content.set(content);
    });

    effect((onCleanup) => {
      const content = this.content();
      if (!content) return;
      const wrapper = this.host.nativeElement;
      let lenis: Lenis | null = null;
      if (this.preference.enabled()) {
        lenis = new Lenis({
          wrapper,
          content,
          autoRaf: true,
          allowNestedScroll: true,
        });
        onCleanup(() => lenis?.destroy());
      }
      this.viewport.attach(wrapper, lenis);
    });

    this.destroyRef.onDestroy(() => {
      this.viewport.detach(this.host.nativeElement);
    });
  }
}
