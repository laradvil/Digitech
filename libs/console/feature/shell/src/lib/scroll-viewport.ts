import { Injectable, signal } from '@angular/core';
import type Lenis from 'lenis';
import type { ScrollToOptions } from 'lenis';

/**
 * Shared handle to the shell's scrolling viewport.
 *
 * `SmoothScroll` attaches the element + Lenis instance, and UI such as the
 * scroll ruler can read progress and drive programmatic scrolls without
 * reaching into the shell's DOM.
 */
@Injectable({ providedIn: 'root' })
export class ScrollViewport {
  private readonly elementState = signal<HTMLElement | null>(null);
  private lenis: Lenis | null = null;

  readonly element = this.elementState.asReadonly();

  attach(element: HTMLElement, lenis: Lenis): void {
    this.lenis = lenis;
    this.elementState.set(element);
  }

  detach(element: HTMLElement): void {
    if (this.elementState() !== element) return;

    this.lenis = null;
    this.elementState.set(null);
  }

  scrollTo(top: number, options: ScrollToOptions = {}): void {
    const element = this.elementState();
    if (!element) return;

    if (this.lenis) {
      this.lenis.scrollTo(top, options);
      return;
    }

    element.scrollTo({
      top,
      behavior: options.immediate ? 'auto' : 'smooth',
    });
  }

  scrollBy(delta: number): void {
    const element = this.elementState();
    if (!element) return;

    this.scrollTo(element.scrollTop + delta, { duration: 0.3 });
  }
}
