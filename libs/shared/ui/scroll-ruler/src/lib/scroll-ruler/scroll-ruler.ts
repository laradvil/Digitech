import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

export interface ScrollRulerController {
  readonly element: () => HTMLElement | null;
  readonly scrollTo: (top: number, immediate: boolean) => void;
  readonly scrollBy: (delta: number) => void;
}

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

@Component({
  selector: 'pos-shared-ui-scroll-ruler',
  templateUrl: './scroll-ruler.html',
  styleUrl: './scroll-ruler.css',
  host: {
    '[class.is-active]': 'active()',
    '[class.is-dragging]': 'dragging()',
    '[class.is-scrolling]': 'scrolling()',
    '[class.is-static]': 'maxScroll() <= 0',
    '[class.pos-ruler--fixed]': 'fixed()',
    '[style.--pos-ruler-width]': 'width()',
    '[style.--pos-ruler-pad]': 'padding()',
    role: 'scrollbar',
    tabindex: '0',
    'aria-orientation': 'vertical',
    '[attr.aria-valuemin]': '0',
    '[attr.aria-valuemax]': '100',
    '[attr.aria-valuenow]': 'pct()',
    '[attr.aria-controls]': 'controlsId()',
    '[attr.aria-label]': 'label()',
    '(focus)': 'onFocus()',
    '(blur)': 'onBlur()',
    '(keydown)': 'onKeyDown($event)',
  },
})
export class ScrollRuler {
  readonly controller = input<ScrollRulerController | null>(null);
  readonly label = input('Scroll position');
  readonly controlsId = input('main-content');
  readonly fixed = input(false);
  readonly width = input('3.375rem');
  readonly padding = input('1.125rem');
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

  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly destroyRef = inject(DestroyRef);
  private readonly scale = viewChild.required<ElementRef<HTMLElement>>('scale');
  protected readonly progress = signal(0);
  protected readonly maxScroll = signal(0);
  protected readonly active = signal(false);
  protected readonly dragging = signal(false);
  protected readonly scrolling = signal(false);
  protected readonly ghost = signal<number | null>(null);
  protected readonly pct = computed(() => Math.round(this.progress() * 100));
  protected readonly digits = computed(() =>
    String(this.pct()).padStart(3, '0').split(''),
  );
  protected readonly readoutAbove = computed(() => this.progress() > 0.94);

  private dragStartY = 0;
  private dragMoved = false;
  private idleTimer: number | undefined;

  constructor() {
    effect((onCleanup) => {
      const controller = this.controller();
      const element = controller?.element() ?? null;
      const onScroll = () => this.measure(element);
      if (element) {
        element.addEventListener('scroll', onScroll, { passive: true });
      } else {
        this.window?.addEventListener('scroll', onScroll, { passive: true });
        this.window?.addEventListener('resize', onScroll, { passive: true });
      }
      const observer = this.window
        ? new ResizeObserver(() => this.measure(element))
        : null;
      if (element && observer) {
        observer.observe(element);
        if (element.firstElementChild)
          observer.observe(element.firstElementChild);
      }
      this.measure(element);
      onCleanup(() => {
        if (element) element.removeEventListener('scroll', onScroll);
        else {
          this.window?.removeEventListener('scroll', onScroll);
          this.window?.removeEventListener('resize', onScroll);
        }
        observer?.disconnect();
      });
    });
    this.destroyRef.onDestroy(() => {
      if (this.idleTimer !== undefined)
        this.window?.clearTimeout(this.idleTimer);
    });
  }

  protected onWheel(event: WheelEvent): void {
    if (this.maxScroll() <= 0) return;
    event.preventDefault();
    const element = this.currentElement();
    const unit =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? (element?.clientHeight ?? this.window?.innerHeight ?? 1)
          : 1;
    if (this.controller()) this.controller()?.scrollBy(event.deltaY * unit);
    else this.window?.scrollBy({ top: event.deltaY * unit, behavior: 'auto' });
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
      if (Math.abs(event.clientY - this.dragStartY) > 4) this.dragMoved = true;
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
    if (target.hasPointerCapture?.(event.pointerId))
      target.releasePointerCapture(event.pointerId);
    if (!this.dragMoved) this.jumpTo(this.pctAt(event), false);
    this.ghost.set(null);
  }
  protected onPointerCancel(event: PointerEvent): void {
    this.dragging.set(false);
    this.ghost.set(null);
    const target = event.currentTarget as HTMLElement;
    if (target.hasPointerCapture?.(event.pointerId))
      target.releasePointerCapture(event.pointerId);
  }
  protected onFocus(): void {
    this.active.set(true);
  }
  protected onBlur(): void {
    this.active.set(false);
    this.ghost.set(null);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const element = this.currentElement();
    const max = this.maxScroll();
    if (max <= 0) return;
    const position = element?.scrollTop ?? this.window?.scrollY ?? 0;
    const page =
      (element?.clientHeight ?? this.window?.innerHeight ?? 0) * 0.85;
    let next: number;
    switch (event.key) {
      case 'ArrowDown':
        next = position + 48;
        break;
      case 'ArrowUp':
        next = position - 48;
        break;
      case 'PageDown':
        next = position + page;
        break;
      case 'PageUp':
        next = position - page;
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
    this.scrollTo(clamp(next, 0, max), false);
  }

  private currentElement(): HTMLElement | null {
    return this.controller()?.element() ?? null;
  }
  private measure(element: HTMLElement | null): void {
    const max = element
      ? Math.max(0, element.scrollHeight - element.clientHeight)
      : Math.max(
          0,
          (this.document.documentElement?.scrollHeight ?? 0) -
            (this.window?.innerHeight ?? 0),
        );
    const position = element?.scrollTop ?? this.window?.scrollY ?? 0;
    this.maxScroll.set(max);
    this.progress.set(max > 0 ? clamp(position / max) : 0);
    if (max > 0) this.flagScrolling();
  }
  private flagScrolling(): void {
    this.scrolling.set(true);
    if (this.idleTimer !== undefined) this.window?.clearTimeout(this.idleTimer);
    this.idleTimer = this.window?.setTimeout(
      () => this.scrolling.set(false),
      IDLE_DELAY_MS,
    );
  }
  private pctAt(event: PointerEvent): number {
    const rect = this.scale().nativeElement.getBoundingClientRect();
    return rect.height > 0
      ? clamp((event.clientY - rect.top) / rect.height)
      : 0;
  }
  private jumpTo(pct: number, immediate: boolean): void {
    this.scrollTo(pct * this.maxScroll(), immediate);
  }
  private scrollTo(top: number, immediate: boolean): void {
    const controller = this.controller();
    if (controller) controller.scrollTo(top, immediate);
    else
      this.window?.scrollTo({ top, behavior: immediate ? 'auto' : 'smooth' });
  }
}
