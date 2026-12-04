import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { LocalizationService } from '@lib/console-core';

import { ScrollViewport } from '../scroll-viewport';

interface RulerTick {
  readonly pct: number;
  readonly major: boolean;
  readonly mid: boolean;
  readonly label: string;
}

const DIGITS = Array.from({ length: 10 }, (_, index) => index);
const IDLE_DELAY_MS = 900;

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

function easeOutExpo(value: number): number {
  return value >= 1 ? 1 : 1 - 2 ** (-10 * value);
}

/**
 * ArtCraft-style vertical ruler that replaces the hidden native scrollbar.
 *
 * It is a fixed overlay on the right edge of the shell's scroll area:
 * - a frosted rail with a tick scale and percent labels,
 * - a needle with a rolling percent readout that tracks the scroll position,
 * - a hover ghost line, click-to-jump, drag-to-scroll and keyboard support.
 *
 * The rail is absolutely positioned so it never adds a layout gutter, and it
 * reads/writes through `ScrollViewport` so it stays in sync with Lenis.
 */
@Component({
  selector: 'pos-console-feature-shell-scroll-ruler',
  templateUrl: './scroll-ruler.html',
  styleUrl: './scroll-ruler.css',
  host: {
    '[class.is-active]': 'active()',
    '[class.is-dragging]': 'dragging()',
    '[class.is-scrolling]': 'scrolling()',
    '[class.is-static]': 'maxScroll() <= 0',
    role: 'scrollbar',
    tabindex: '0',
    'aria-orientation': 'vertical',
    '[attr.aria-valuemin]': '0',
    '[attr.aria-valuemax]': '100',
    '[attr.aria-valuenow]': 'pct()',
    '[attr.aria-controls]': 'controlsId',
    '[attr.aria-label]': 'label()',
    '(focus)': 'onFocus()',
    '(blur)': 'onBlur()',
    '(keydown)': 'onKeyDown($event)',
  },
})
export class ScrollRuler {
  protected readonly controlsId = 'pos-shell-content';
  protected readonly digitValues = DIGITS;
  protected readonly ticks: readonly RulerTick[] = Array.from(
    { length: 101 },
    (_, pct) => ({
      pct,
      major: pct % 10 === 0,
      mid: pct % 5 === 0 && pct % 10 !== 0,
      label: String(pct).padStart(2, '0'),
    }),
  );

  private readonly viewport = inject(ScrollViewport);
  private readonly i18n = inject(LocalizationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly scale = viewChild.required<ElementRef<HTMLElement>>('scale');

  protected readonly progress = signal(0);
  protected readonly maxScroll = signal(0);
  protected readonly active = signal(false);
  protected readonly dragging = signal(false);
  protected readonly scrolling = signal(false);
  protected readonly ghost = signal<number | null>(null);

  protected readonly pct = computed(() => Math.round(this.progress() * 100));
  protected readonly label = computed(() => this.i18n.t('shell.scrollRuler'));
  protected readonly digits = computed(() =>
    String(this.pct()).padStart(3, '0').split(''),
  );
  protected readonly readoutAbove = computed(() => this.progress() > 0.94);

  private dragStartY = 0;
  private dragMoved = false;
  private idleTimer: number | undefined;

  constructor() {
    effect((onCleanup) => {
      const element = this.viewport.element();
      if (!element) return;

      const onScroll = () => this.measure(element);
      element.addEventListener('scroll', onScroll, { passive: true });

      const observer = new ResizeObserver(() => this.measure(element));
      observer.observe(element);
      if (element.firstElementChild) {
        observer.observe(element.firstElementChild);
      }

      this.measure(element);

      onCleanup(() => {
        element.removeEventListener('scroll', onScroll);
        observer.disconnect();
      });
    });

    this.destroyRef.onDestroy(() => {
      if (this.idleTimer !== undefined) window.clearTimeout(this.idleTimer);
    });
  }

  protected onWheel(event: WheelEvent): void {
    if (this.maxScroll() <= 0) return;

    event.preventDefault();
    const unit =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? (this.viewport.element()?.clientHeight ?? 1)
          : 1;
    this.viewport.scrollBy(event.deltaY * unit);
  }

  protected onPointerEnter(): void {
    this.active.set(true);
  }

  protected onPointerLeave(): void {
    if (this.dragging()) return;
    this.active.set(false);
    this.ghost.set(null);
  }

  protected onPointerMove(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;

    const pct = this.pctAt(event);
    this.ghost.set(pct);

    if (this.dragging()) {
      if (Math.abs(event.clientY - this.dragStartY) > 4) {
        this.dragMoved = true;
      }
      if (this.dragMoved) this.jumpTo(pct, true);
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;

    event.preventDefault();
    this.dragging.set(true);
    this.active.set(true);
    this.dragMoved = false;
    this.dragStartY = event.clientY;
    this.ghost.set(this.pctAt(event));
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  protected onPointerUp(event: PointerEvent): void {
    if (!this.dragging()) return;

    this.dragging.set(false);
    const target = event.currentTarget as HTMLElement;
    if (target.hasPointerCapture?.(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }

    if (!this.dragMoved) this.jumpTo(this.pctAt(event), false);
    this.ghost.set(null);
  }

  protected onPointerCancel(event: PointerEvent): void {
    this.dragging.set(false);
    this.ghost.set(null);
    const target = event.currentTarget as HTMLElement;
    if (target.hasPointerCapture?.(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
  }

  protected onFocus(): void {
    this.active.set(true);
  }

  protected onBlur(): void {
    this.active.set(false);
    this.ghost.set(null);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const element = this.viewport.element();
    const max = this.maxScroll();
    if (!element || max <= 0) return;

    const page = element.clientHeight * 0.85;
    let next: number;

    switch (event.key) {
      case 'ArrowDown':
        next = element.scrollTop + 48;
        break;
      case 'ArrowUp':
        next = element.scrollTop - 48;
        break;
      case 'PageDown':
        next = element.scrollTop + page;
        break;
      case 'PageUp':
        next = element.scrollTop - page;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = max;
        break;
      default:
        return;
    }

    event.preventDefault();
    this.viewport.scrollTo(clamp(next, 0, max), {
      duration: 0.45,
      easing: easeOutExpo,
    });
  }

  private measure(element: HTMLElement): void {
    const max = Math.max(0, element.scrollHeight - element.clientHeight);
    this.maxScroll.set(max);
    this.progress.set(max > 0 ? clamp(element.scrollTop / max) : 0);

    if (max > 0) this.flagScrolling();
  }

  private flagScrolling(): void {
    this.scrolling.set(true);
    if (this.idleTimer !== undefined) window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(
      () => this.scrolling.set(false),
      IDLE_DELAY_MS,
    );
  }

  private pctAt(event: PointerEvent): number {
    const rect = this.scale().nativeElement.getBoundingClientRect();
    if (rect.height <= 0) return 0;
    return clamp((event.clientY - rect.top) / rect.height);
  }

  private jumpTo(pct: number, immediate: boolean): void {
    this.viewport.scrollTo(pct * this.maxScroll(), {
      ...(immediate
        ? { immediate: true }
        : { duration: 0.8, easing: easeOutExpo }),
    });
  }
}
