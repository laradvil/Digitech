import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Service, signal } from '@angular/core';
import Lenis from 'lenis';

/**
 * Root Lenis inertial scrolling coordinator for `@app/landing`.
 *
 * Automatically stays disabled under `prefers-reduced-motion: reduce` or
 * non-browser environments so native scrolling remains untouched.
 * TODO: Merge this with one on console
 */
@Service()
export class UiSmoothScroll {
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private lenis: Lenis | null = null;
  private initialized = false;
  readonly active = signal(false);

  constructor() {
    this.destroyRef.onDestroy(() => this.destroy());
  }

  init(): void {
    if (this.initialized) {
      return;
    }
    this.initialized = true;

    const win = this.doc.defaultView;
    if (!win) {
      return;
    }

    const reducedMotion = win.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reducedMotion) {
      return;
    }

    this.lenis = new Lenis({
      autoRaf: true,
      smoothWheel: true,
      lerp: 0.1,
    });
    this.active.set(true);
  }

  scrollTo(target: string | number | HTMLElement, offset = 0): void {
    if (this.lenis) {
      this.lenis.scrollTo(target, { offset });
      return;
    }

    if (typeof target === 'number') {
      this.doc.defaultView?.scrollTo({ top: target, behavior: 'auto' });
      return;
    }

    const element =
      typeof target === 'string'
        ? this.doc.querySelector<HTMLElement>(target)
        : target;
    element?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }

  destroy(): void {
    this.lenis?.destroy();
    this.lenis = null;
    this.active.set(false);
    this.initialized = false;
  }
}
