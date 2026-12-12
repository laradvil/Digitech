import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  effect,
  inject,
  signal,
  input,
  booleanAttribute,
} from '@angular/core';
import Lenis from 'lenis';

import { SmoothScrollViewport } from './smooth-scroll-viewport';

/**
 * Optional Lenis-based inertial scrolling for a fixed-height scroll container.
 *
 * The shell hides the native scrollbar (see shell.css), so smooth scrolling
 * keeps the content feeling responsive without bringing back a layout gutter
 * that would shift the UI between routes. The UI/UX preference controls whether
 * Lenis is attached; native scrolling remains available when disabled.
 */
@Directive({ selector: '[posSmoothScroll]' })
export class SmoothScroll {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly viewport = inject(SmoothScrollViewport);
  private readonly content = signal<HTMLElement | null>(null);

  readonly posSmoothScrollEnabled = input<unknown>(false, {
    transform: booleanAttribute,
  });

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
      if (this.posSmoothScrollEnabled()) {
        lenis = new Lenis({
          allowNestedScroll: true,
          autoRaf: true,
          wrapper,
          content,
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
