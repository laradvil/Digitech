import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
} from '@angular/core';
import Lenis from 'lenis';

import { ScrollViewport } from './scroll-viewport';

/**
 * Inertial wheel scrolling for a fixed-height scroll container.
 *
 * The shell hides the native scrollbar (see shell.css), so smooth scrolling
 * keeps the content feeling responsive without bringing back a layout gutter
 * that would shift the UI between routes.
 */
@Directive({
  selector: '[posSmoothScroll]',
})
export class SmoothScroll {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly viewport = inject(ScrollViewport);
  private lenis?: Lenis;

  constructor() {
    afterNextRender(() => {
      const wrapper = this.host.nativeElement;
      const content = wrapper.firstElementChild;

      if (!(content instanceof HTMLElement)) return;

      this.lenis = new Lenis({
        wrapper,
        content,
        autoRaf: true,
        allowNestedScroll: true,
      });
      this.viewport.attach(wrapper, this.lenis);
    });

    this.destroyRef.onDestroy(() => {
      this.viewport.detach(this.host.nativeElement);
      this.lenis?.destroy();
      this.lenis = undefined;
    });
  }
}
