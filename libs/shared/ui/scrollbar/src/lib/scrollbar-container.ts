import { signal, Signal } from '@angular/core';

import { ScrollRulerController } from './scrollbar';

export interface ElementScrollControllerOptions {
  /** Target container element, getter, or Angular Signal. */
  readonly element:
    | HTMLElement
    | null
    | (() => HTMLElement | null)
    | Signal<HTMLElement | null>;
  /** Default scroll behavior when `immediate` is false. Defaults to `'smooth'`. */
  readonly behavior?: ScrollBehavior;
}

function toElementSignal(
  source: ElementScrollControllerOptions['element'],
): Signal<HTMLElement | null> {
  if (typeof source === 'function') {
    return source as Signal<HTMLElement | null>;
  }
  const current = signal<HTMLElement | null>(source ?? null);
  return current.asReadonly();
}

export function createElementScrollController(
  options: ElementScrollControllerOptions,
): ScrollRulerController {
  const element = toElementSignal(options.element);
  const defaultBehavior: ScrollBehavior = options.behavior ?? 'smooth';

  return {
    element,
    scrollTo(top: number, immediate: boolean): void {
      const el = element();
      if (!el) return;
      const max = Math.max(0, el.scrollHeight - el.clientHeight);
      const clampedTop = Math.min(max, Math.max(0, top));
      el.scrollTo({
        top: clampedTop,
        behavior: immediate ? 'auto' : defaultBehavior,
      });
    },
    scrollBy(delta: number): void {
      const el = element();
      if (!el) return;
      el.scrollBy({
        top: delta,
        behavior: 'auto',
      });
    },
  };
}
