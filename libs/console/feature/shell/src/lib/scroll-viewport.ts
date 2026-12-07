import { Injectable, signal } from '@angular/core';
import type Lenis from 'lenis';
import type { ScrollToOptions } from 'lenis';

/**
 * Shared handle to the shell's scrolling viewport.
 *
 * `SmoothScroll` attaches the element with an optional Lenis instance, so UI
 * such as the scroll ruler can work with either native or inertial scrolling.
 */
@Injectable({ providedIn: 'root' })
export class ScrollViewport {
  private readonly elementState = signal<HTMLElement | null>(null);
  private lenis: Lenis | null = null;

  readonly element = this.elementState.asReadonly();

  attach(element: HTMLElement, lenis: Lenis | null): void {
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
      behavior: 'auto',
    });
  }

  scrollBy(delta: number): void {
    const element = this.elementState();
    if (!element) return;

    this.scrollTo(element.scrollTop + delta, { duration: 0.3 });
  }
}
