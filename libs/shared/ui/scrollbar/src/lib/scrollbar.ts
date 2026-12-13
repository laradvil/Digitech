import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  Component,
  computed,
  contentChild,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import {
  resolveChapterCandidates,
  ScrollRulerChapterLabel,
  ScrollRulerChapterRegistry,
} from './scrollbar-chapter';
import {
  DEFAULT_SCROLL_RULER_CONFIG,
  mergeScrollRulerConfig,
  ResolvedScrollRulerConfig,
  SCROLL_RULER_CONFIG,
  ScrollRulerChapterChangeEvent,
  ScrollRulerChapterItem,
  ScrollRulerConfig,
  ScrollRulerKeyModifier,
  ScrollRulerResolvedChapter,
} from './scrollbar.config';

export interface ScrollRulerController {
  readonly element: () => HTMLElement | null;
  readonly scrollTo: (top: number, immediate: boolean) => void;
  readonly scrollBy: (delta: number) => void;
}

interface RulerTick {
  readonly pct: number;
  readonly major: boolean;
  readonly mid: boolean;
  readonly showLabel: boolean;
  readonly label: string;
}

const DIGITS: readonly number[] = Array.from(
  { length: 10 },
  (_, index) => index,
);

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

@Component({
  selector: 'pos-shared-ui-scroll-ruler',
  templateUrl: './scrollbar.html',
  styleUrls: [
    './scrollbar.css',
    './scrollbar-chapters.css',
    './scrollbar-indicators.css',
  ],
  imports: [NgTemplateOutlet],
  host: {
    tabindex: '0',
    role: 'scrollbar',
    '(blur)': 'onBlur()',
    '(focus)': 'onFocus()',
    '(keydown)': 'onKeyDown($event)',
    'aria-orientation': 'vertical',
    '[class.is-active]': 'active()',
    '[class.is-dragging]': 'dragging()',
    '[class.is-scrolling]': 'scrolling()',
    '[class.is-static]': 'maxScroll() <= 0',
    '[class.is-touch-hidden]': 'config().root.hideOnTouch',
    '[class.pos-ruler--left]': 'config().root.side === "left"',
    '[class.pos-ruler--right]': 'config().root.side === "right"',
    '[class.pos-ruler--fixed]': 'fixed()',
    '[attr.data-reveal]': 'config().root.reveal',
    '[style.--pos-ruler-width]': 'width()',
    '[style.--pos-ruler-pad]': 'padding()',
    '[style.--pos-ruler-hit-width]': 'config().root.hitWidth',
    '[attr.aria-valuemin]': '0',
    '[attr.aria-valuemax]': '100',
    '[attr.aria-valuenow]': 'pct()',
    '[attr.aria-controls]': 'controlsId()',
    '[attr.aria-label]': 'label()',
  },
})
export class ScrollRuler {
  readonly #document = inject(DOCUMENT);
  readonly #window = this.#document.defaultView;
  readonly #hostElement =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly #destroyRef = inject(DestroyRef);
  readonly #providedConfig = inject(SCROLL_RULER_CONFIG, { optional: true });
  readonly #registry = inject(ScrollRulerChapterRegistry);

  #dragStartY = 0;
  #dragMoved = false;
  #idleTimer: number | undefined;
  #lastEmittedChapterId: string | null = null;
  #lastEmittedChapterObj: ScrollRulerResolvedChapter | null = null;
  #lastEmittedProgress = -1;

  readonly controller = input<ScrollRulerController | null>(null);
  readonly config = input<
    ResolvedScrollRulerConfig,
    ScrollRulerConfig | undefined
  >(DEFAULT_SCROLL_RULER_CONFIG, {
    transform: (val: ScrollRulerConfig | undefined) =>
      mergeScrollRulerConfig(this.#providedConfig, val),
  });
  readonly chaptersInput = input<readonly ScrollRulerChapterItem[]>([], {
    // eslint-disable-next-line @angular-eslint/no-input-rename
    alias: 'chapters',
  });
  readonly label = input('Scroll position');
  readonly controlsId = input('main-content');
  readonly fixed = input<unknown>(false, { transform: booleanAttribute });
  readonly width = input('3.375rem');
  readonly padding = input('1.125rem');
  readonly chapterChange = output<ScrollRulerChapterChangeEvent>();
  readonly progressChange = output<number>();

  readonly layoutRevision = signal(0);
  readonly scale = viewChild.required<ElementRef<HTMLElement>>('scale');

  protected readonly digitValues = DIGITS;
  protected readonly progress = signal(0);
  protected readonly maxScroll = signal(0);
  protected readonly active = signal(false);
  protected readonly dragging = signal(false);
  protected readonly scrolling = signal(false);
  protected readonly ghost = signal<number | null>(null);
  protected readonly hoveredChapter = signal<ScrollRulerResolvedChapter | null>(
    null,
  );
  protected readonly keyboardJumpActive = signal(true);
  protected readonly customLabelTemplate = contentChild(
    ScrollRulerChapterLabel,
  );
  protected readonly chapters = computed<readonly ScrollRulerResolvedChapter[]>(
    () => {
      void this.layoutRevision();
      const cfg = this.config();
      if (!cfg.chapters.enabled) {
        return [];
      }
      return resolveChapterCandidates(
        this.#document,
        this.currentElement(),
        this.#registry.sources(),
        cfg.chapters.selector,
        cfg.chapters.labelAttribute,
        this.chaptersInput(),
        this.maxScroll(),
      );
    },
  );
  protected readonly ticks = computed<readonly RulerTick[]>(() => {
    const scaleCfg = this.config().scale;
    const divisions = Math.max(1, Math.floor(scaleCfg.divisions));
    const majorEvery = Math.max(1, Math.floor(scaleCfg.majorEvery));
    const midEvery = Math.max(1, Math.floor(scaleCfg.midEvery));
    const labelEvery = Math.max(1, Math.floor(scaleCfg.labelEvery));
    return Array.from({ length: divisions + 1 }, (_, step) => {
      const ratio = step / divisions;
      const pct = ratio * 100;
      const major = step % majorEvery === 0;
      const mid = !major && step % midEvery === 0;
      const showLabel = scaleCfg.showLabels && major && step % labelEvery === 0;
      return {
        pct,
        major,
        mid,
        showLabel,
        label: scaleCfg.formatLabel(ratio * 100),
      };
    });
  });
  protected readonly pct = computed(() => Math.round(this.progress() * 100));
  protected readonly digits = computed(() => {
    const count = Math.max(1, Math.floor(this.config().readout.digits));
    return String(this.pct()).padStart(count, '0').split('');
  });
  protected readonly readoutAbove = computed(
    () => this.progress() > this.config().readout.flipAboveAt,
  );
  protected readonly activeChapter =
    computed<ScrollRulerResolvedChapter | null>(() => {
      const list = this.chapters();
      const cfg = this.config();
      if (!cfg.chapters.enabled || list.length === 0) {
        return null;
      }
      const max = this.maxScroll();
      if (max <= 0) {
        return list[0] ?? null;
      }
      const element = this.currentElement();
      const scrollTop = element?.scrollTop ?? this.#window?.scrollY ?? 0;
      const viewportHeight =
        element?.clientHeight ?? this.#window?.innerHeight ?? 0;
      if (cfg.chapters.lastAtEnd && scrollTop >= max - 1) {
        return list[list.length - 1] ?? null;
      }
      const triggerLine =
        scrollTop + viewportHeight * clamp(cfg.chapters.activationPoint);
      let current: ScrollRulerResolvedChapter | null = null;
      for (const ch of list) {
        if (ch.offsetTop <= triggerLine + 1) {
          current = ch;
        } else {
          break;
        }
      }
      return current ?? list[0] ?? null;
    });
  protected readonly activeChapterFormatted = computed(() => {
    const ch = this.activeChapter();
    const total = this.chapters().length;
    if (!ch) {
      return '';
    }
    return this.config().chapters.formatLabel(ch, total);
  });

  protected setKeyboardJumpEnabled(enabled: boolean): void {
    this.keyboardJumpActive.set(enabled);
  }

  protected toggleKeyboardJump(): boolean {
    const next = !this.keyboardJumpActive();
    this.keyboardJumpActive.set(next);
    return next;
  }

  private matchesKeyAndModifier(
    event: KeyboardEvent,
    targetKey: string,
    modifier: ScrollRulerKeyModifier,
  ): boolean {
    if (!targetKey || event.key.toLowerCase() !== targetKey.toLowerCase()) {
      return false;
    }
    const alt = event.altKey;
    const ctrl = event.ctrlKey;
    const meta = event.metaKey;
    const shift = event.shiftKey;
    switch (modifier) {
      case 'alt':
        return alt && !ctrl && !meta && !shift;
      case 'ctrl':
        return ctrl && !alt && !meta && !shift;
      case 'meta':
        return meta && !alt && !ctrl && !shift;
      case 'shift':
        return shift && !alt && !ctrl && !meta;
      case 'none':
        return !alt && !ctrl && !meta && !shift;
    }
  }

  private shouldIgnoreKeyEvent(event: KeyboardEvent): boolean {
    const chaptersCfg = this.config().chapters;
    if (chaptersCfg.ignoreRepeat && event.repeat) {
      return true;
    }
    if (!(event.target instanceof Element)) {
      return false;
    }
    const selectors = [...chaptersCfg.ignoreSelectors];
    if (chaptersCfg.ignoreEditable && event.target instanceof HTMLElement) {
      if (event.target.isContentEditable) {
        return true;
      }
    }
    for (const selector of selectors) {
      const trimmed = selector.trim();
      if (!trimmed) {
        continue;
      }
      try {
        if (event.target.closest(trimmed) !== null) {
          return true;
        }
      } catch {
        // Ignore invalid selector in user config
      }
    }
    return false;
  }

  // Keep config toggle state in sync if `config().chapters.keyboardJump` changes:
  protected readonly syncKeyboardJumpConfig = effect(() => {
    this.keyboardJumpActive.set(this.config().chapters.keyboardJump);
  });

  refresh(): void {
    this.measure(this.currentElement());
  }

  goToChapter(
    target: ScrollRulerResolvedChapter | string | number,
    immediate = false,
  ): void {
    this.refresh();
    const list = this.chapters();
    if (list.length === 0) {
      return;
    }
    let resolved: ScrollRulerResolvedChapter | undefined;
    if (typeof target === 'number') {
      resolved = list.find((c) => c.index === target);
    } else if (typeof target === 'string') {
      resolved = list.find((c) => c.id === target);
    } else {
      resolved =
        list.find((c) => c.id === target.id && c.index === target.index) ??
        target;
    }
    if (!resolved) return;
    const margin = this.config().chapters.scrollMargin;
    const desiredTop = clamp(resolved.offsetTop - margin, 0, this.maxScroll());
    this.scrollTo(desiredTop, immediate || !this.config().interaction.smooth);
  }

  nextChapter(immediate = false): void {
    const list = this.chapters();
    if (list.length === 0) {
      return;
    }
    const current = this.activeChapter();
    if (!current) {
      this.goToChapter(list[0], immediate);
      return;
    }
    const next = list.find((c) => c.index === current.index + 1);
    if (next) {
      this.goToChapter(next, immediate);
    }
  }

  previousChapter(immediate = false): void {
    const list = this.chapters();
    if (list.length === 0) {
      return;
    }
    const current = this.activeChapter();
    if (!current) {
      this.goToChapter(list[list.length - 1], immediate);
      return;
    }
    const prev = list.find((c) => c.index === current.index - 1);
    if (prev) {
      this.goToChapter(prev, immediate);
    }
  }

  protected formatChapterLabel(ch: ScrollRulerResolvedChapter): string {
    return this.config().chapters.formatLabel(ch, this.chapters().length);
  }

  protected isChapterLabelVisible(ch: ScrollRulerResolvedChapter): boolean {
    const cfg = this.config();
    if (!cfg.chapters.enabled) return false;
    const mode = cfg.chapters.labels;
    if (mode === 'never') return false;
    if (mode === 'always') return true;
    const isActive = this.activeChapter()?.id === ch.id;
    const isHovered = this.hoveredChapter()?.id === ch.id;
    if (mode === 'active') return isActive || isHovered;
    if (mode === 'hover') return isHovered;
    return false;
  }

  protected onWheel(event: WheelEvent): void {
    const cfg = this.config().interaction;
    if (!cfg.wheel || this.maxScroll() <= 0) {
      return;
    }
    event.preventDefault();
    const element = this.currentElement();
    const unit =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? (element?.clientHeight ?? this.#window?.innerHeight ?? 1)
          : 1;
    const delta = event.deltaY * unit;
    if (this.controller()) {
      this.controller()?.scrollBy(delta);
    } else {
      this.#window?.scrollBy({
        top: delta,
        behavior: cfg.smooth ? 'smooth' : 'auto',
      });
    }
  }

  protected onPointerEnter(): void {
    this.active.set(true);
  }

  protected onPointerLeave(): void {
    if (this.dragging()) return;
    this.active.set(false);
    this.ghost.set(null);
    this.hoveredChapter.set(null);
  }

  protected onPointerMove(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    const rawPct = this.pctAt(event);
    const snapped = this.findSnappedChapter(rawPct);
    this.hoveredChapter.set(snapped);
    const effectivePct = snapped ? snapped.progress : rawPct;
    if (this.config().interaction.ghost) {
      this.ghost.set(effectivePct);
    }
    const dragCfg = this.config().interaction;
    if (dragCfg.drag && this.dragging()) {
      if (Math.abs(event.clientY - this.#dragStartY) > dragCfg.dragThreshold) {
        this.#dragMoved = true;
      }
      if (this.#dragMoved) {
        this.jumpTo(rawPct, true);
      }
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    event.preventDefault();
    const rawPct = this.pctAt(event);
    const snapped = this.findSnappedChapter(rawPct);
    this.active.set(true);
    this.hoveredChapter.set(snapped);
    if (this.config().interaction.drag) {
      this.dragging.set(true);
      this.#dragMoved = false;
      this.#dragStartY = event.clientY;
      if (this.config().interaction.ghost) {
        this.ghost.set(snapped ? snapped.progress : rawPct);
      }
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } else if (snapped) {
      this.goToChapter(snapped);
    } else {
      this.jumpTo(rawPct, false);
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    if (!this.dragging()) return;
    this.dragging.set(false);
    const target = event.currentTarget as HTMLElement;
    if (target.hasPointerCapture?.(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
    if (!this.#dragMoved) {
      const rawPct = this.pctAt(event);
      const snapped = this.findSnappedChapter(rawPct);
      if (snapped) {
        this.goToChapter(snapped);
      } else {
        this.jumpTo(rawPct, false);
      }
    }
    this.ghost.set(null);
  }

  protected onPointerCancel(event: PointerEvent): void {
    this.dragging.set(false);
    this.ghost.set(null);
    this.hoveredChapter.set(null);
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
    this.hoveredChapter.set(null);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const interaction = this.config().interaction;
    if (!interaction.keyboard) return;
    if (this.handleChapterJumpKeyDown(event)) {
      event.preventDefault();
      if (event.key === 'ArrowDown') {
        this.nextChapter();
      } else {
        this.previousChapter();
      }
      return;
    }
    const element = this.currentElement();
    const max = this.maxScroll();
    if (max <= 0) {
      return;
    }
    const position = element?.scrollTop ?? this.#window?.scrollY ?? 0;
    const page =
      (element?.clientHeight ?? this.#window?.innerHeight ?? 0) *
      interaction.pageFactor;
    const step = interaction.keyStep;
    let next: number;
    switch (event.key) {
      case 'ArrowDown':
        next = position + step;
        break;
      case 'ArrowUp':
        next = position - step;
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

  private handleChapterJumpKeyDown(event: KeyboardEvent): boolean {
    const interaction = this.config().interaction;
    const chaptersCfg = this.config().chapters;
    return (
      interaction.keyboard &&
      chaptersCfg.enabled &&
      chaptersCfg.keyboardJump &&
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      (event.key === 'ArrowDown' || event.key === 'ArrowUp')
    );
  }

  private findSnappedChapter(pct: number): ScrollRulerResolvedChapter | null {
    const cfg = this.config().chapters;
    if (!cfg.enabled || cfg.snapRadius <= 0) {
      return null;
    }
    const list = this.chapters();
    if (list.length === 0) {
      return null;
    }
    let closest: ScrollRulerResolvedChapter | null = null;
    let minDist = cfg.snapRadius;
    for (const ch of list) {
      const dist = Math.abs(ch.progress - pct);
      if (dist <= minDist) {
        minDist = dist;
        closest = ch;
      }
    }
    return closest;
  }

  private currentElement(): HTMLElement | null {
    return this.controller()?.element() ?? null;
  }

  private measure(element: HTMLElement | null): void {
    const max = element
      ? Math.max(0, element.scrollHeight - element.clientHeight)
      : Math.max(
          0,
          (this.#document.documentElement?.scrollHeight ?? 0) -
            (this.#window?.innerHeight ?? 0),
        );
    const position = element?.scrollTop ?? this.#window?.scrollY ?? 0;
    this.maxScroll.set(max);
    this.progress.set(max > 0 ? clamp(position / max) : 0);
    this.layoutRevision.update((rev) => rev + 1);
    if (max > 0) {
      this.flagScrolling();
    }
  }

  private flagScrolling(): void {
    this.scrolling.set(true);
    const delay = Math.max(0, this.config().root.idleDelayMs);
    if (this.#idleTimer !== undefined) {
      this.#window?.clearTimeout(this.#idleTimer);
    }
    this.#idleTimer = this.#window?.setTimeout(
      () => this.scrolling.set(false),
      delay,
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
    const behavior =
      immediate || !this.config().interaction.smooth ? 'auto' : 'smooth';
    if (controller) {
      controller.scrollTo(top, immediate);
    } else {
      this.#window?.scrollTo({ top, behavior });
    }
  }

  constructor() {
    effect((onCleanup) => {
      const element = this.controller()?.element() ?? null;
      const cfg = this.config();
      const onScrollOrResize = () => this.measure(element);

      const onDocumentKeyDown = (event: KeyboardEvent): void => {
        if (this.shouldIgnoreKeyEvent(event)) {
          return;
        }
        const chaptersCfg = this.config().chapters;
        if (!this.config().interaction.keyboard || !chaptersCfg.enabled) {
          return;
        }
        if (
          chaptersCfg.toggleKey &&
          this.matchesKeyAndModifier(
            event,
            chaptersCfg.toggleKey,
            chaptersCfg.toggleModifier,
          )
        ) {
          if (chaptersCfg.preventDefault) {
            event.preventDefault();
          }
          this.toggleKeyboardJump();
          return;
        }
        if (!chaptersCfg.keyboardJump || !this.keyboardJumpActive()) {
          return;
        }
        if (
          event.target instanceof Node &&
          this.#hostElement.contains(event.target)
        ) {
          return;
        }
        if (
          this.matchesKeyAndModifier(
            event,
            chaptersCfg.nextChapterKey,
            chaptersCfg.jumpModifier,
          )
        ) {
          if (chaptersCfg.preventDefault) {
            event.preventDefault();
          }
          this.nextChapter();
        } else if (
          this.matchesKeyAndModifier(
            event,
            chaptersCfg.previousChapterKey,
            chaptersCfg.jumpModifier,
          )
        ) {
          if (chaptersCfg.preventDefault) {
            event.preventDefault();
          }
          this.previousChapter();
        }
      };
      if (element) {
        element.addEventListener('scroll', onScrollOrResize, { passive: true });
      } else {
        this.#window?.addEventListener('scroll', onScrollOrResize, {
          passive: true,
        });
        this.#window?.addEventListener('resize', onScrollOrResize, {
          passive: true,
        });
      }
      this.#document.addEventListener('keydown', onDocumentKeyDown);
      const resizeObserver =
        this.#window && typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => this.measure(element))
          : null;
      if (resizeObserver) {
        if (element) {
          resizeObserver.observe(element);
          if (element.firstElementChild) {
            resizeObserver.observe(element.firstElementChild);
          }
        } else if (this.#document.body) {
          resizeObserver.observe(this.#document.body);
        }
      }
      const mutationObserver =
        this.#window && typeof MutationObserver !== 'undefined'
          ? new MutationObserver(() => this.measure(element))
          : null;
      if (mutationObserver) {
        const target = element ?? this.#document.body;
        if (target) {
          mutationObserver.observe(target, { childList: true, subtree: true });
        }
      }
      void this.chaptersInput();
      void this.#registry.sources();
      void cfg.chapters.selector;
      void cfg.chapters.labelAttribute;
      void cfg.chapters.enabled;
      this.measure(element);
      onCleanup(() => {
        if (element) {
          element.removeEventListener('scroll', onScrollOrResize);
        } else {
          this.#window?.removeEventListener('scroll', onScrollOrResize);
          this.#window?.removeEventListener('resize', onScrollOrResize);
        }
        this.#document.removeEventListener('keydown', onDocumentKeyDown);
        resizeObserver?.disconnect();
        mutationObserver?.disconnect();
      });
    });

    effect(() => {
      const current = this.activeChapter();
      const total = this.chapters().length;
      const currentId = current?.id ?? null;
      if (currentId !== this.#lastEmittedChapterId) {
        const previous = this.#lastEmittedChapterObj;
        this.#lastEmittedChapterId = currentId;
        this.#lastEmittedChapterObj = current;
        this.chapterChange.emit({
          chapter: current,
          previous,
          index: current?.index ?? 0,
          total,
        });
      }
    });

    effect(() => {
      const p = this.progress();
      if (Math.abs(p - this.#lastEmittedProgress) > 0.0001) {
        this.#lastEmittedProgress = p;
        this.progressChange.emit(p);
      }
    });

    this.#destroyRef.onDestroy(() => {
      if (this.#idleTimer !== undefined) {
        this.#window?.clearTimeout(this.#idleTimer);
      }
    });
  } // EOL constructor
}
