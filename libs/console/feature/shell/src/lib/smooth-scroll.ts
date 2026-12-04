import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
} from '@angular/core';
import Lenis from 'lenis';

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
    });

    this.destroyRef.onDestroy(() => {
      this.lenis?.destroy();
      this.lenis = undefined;
    });
  }
}
