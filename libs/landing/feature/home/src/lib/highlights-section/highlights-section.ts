import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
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
import { HighlightSlide } from '@lp/domain';

import { LpMarqueeEyebrow } from '../marquee-eyebrow';
import { LpHighlightPills } from './highlight-pills/highlight-pills';
import { LpHighlightStage } from './highlight-stage/highlight-stage';

const PILL_ADVANCE_MS = 4200;

/**
 * Multi-slide interactive feature showcase (`Solo`, `Team`, `Stores`) with
 * marquee eyebrow, auto-advancing feature pills, 16-state stage, slide dots,
 * keyboard arrows, and swipe support.
 */
@Component({
  selector: 'lp-highlights-section',
  templateUrl: './highlights-section.html',
  imports: [LpMarqueeEyebrow, LpHighlightPills, LpHighlightStage],
})
export class LpHighlightsSection {
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sectionRoot =
    viewChild<ElementRef<HTMLElement>>('sectionRoot');

  readonly slides = input.required<readonly HighlightSlide[]>();

  readonly durationMs = PILL_ADVANCE_MS;
  readonly activeSlideIndex = signal(0);
  readonly activePillIndex = signal(0);
  readonly userPaused = signal(false);
  readonly pillHovered = signal(false);
  readonly pillFocused = signal(false);
  readonly inView = signal(false);
  readonly reducedMotion = signal(false);

  readonly autoAdvancing = computed(
    () =>
      this.inView() &&
      !this.userPaused() &&
      !this.pillHovered() &&
      !this.pillFocused() &&
      !this.reducedMotion(),
  );

  readonly activeSlide = computed(() => {
    const list = this.slides();
    return list[this.activeSlideIndex()] ?? list[0];
  });

  readonly activePill = computed(() => {
    const pills = this.activeSlide().pills;
    return pills[this.activePillIndex()] ?? pills[0];
  });

  private pointerStartX: number | null = null;
  private pointerStartY: number | null = null;

  constructor() {
    effect((onCleanup) => {
      if (!this.autoAdvancing()) {
        return;
      }
      const win = this.doc.defaultView;
      if (!win) {
        return;
      }

      const slideIdx = this.activeSlideIndex();
      const pillIdx = this.activePillIndex();
      const slideList = this.slides();
      const pillCount = slideList[slideIdx]?.pills.length ?? 1;

      const timer = win.setTimeout(() => {
        const nextPill = pillIdx + 1;
        if (nextPill < pillCount) {
          this.activePillIndex.set(nextPill);
        } else {
          this.activeSlideIndex.set((slideIdx + 1) % slideList.length);
          this.activePillIndex.set(0);
        }
      }, PILL_ADVANCE_MS);

      onCleanup(() => win.clearTimeout(timer));
    });

    afterNextRender(() => {
      const win = this.doc.defaultView;
      if (!win) {
        return;
      }

      const mediaQuery = win.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion.set(mediaQuery.matches);
      const onMediaChange = (event: MediaQueryListEvent): void => {
        this.reducedMotion.set(event.matches);
      };
      mediaQuery.addEventListener('change', onMediaChange);

      const rootEl = this.sectionRoot()?.nativeElement;
      let observer: IntersectionObserver | null = null;
      if (rootEl && typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(
          (entries) => {
            this.inView.set(entries.some((entry) => entry.isIntersecting));
          },
          { threshold: 0.1 },
        );
        observer.observe(rootEl);
      } else {
        this.inView.set(true);
      }

      this.destroyRef.onDestroy(() => {
        observer?.disconnect();
        mediaQuery.removeEventListener('change', onMediaChange);
      });
    });
  }

  selectPill(index: number): void {
    this.activePillIndex.set(index);
    this.userPaused.set(true);
  }

  selectSlide(index: number): void {
    const count = this.slides().length;
    if (count === 0) {
      return;
    }
    const normalized = ((index % count) + count) % count;
    this.activeSlideIndex.set(normalized);
    this.activePillIndex.set(0);
  }

  previousSlide(): void {
    this.selectSlide(this.activeSlideIndex() - 1);
  }

  nextSlide(): void {
    this.selectSlide(this.activeSlideIndex() + 1);
  }

  resumeAutoAdvance(): void {
    this.userPaused.set(false);
  }

  onPointerDown(event: PointerEvent): void {
    this.pointerStartX = event.clientX;
    this.pointerStartY = event.clientY;
  }

  onPointerUp(event: PointerEvent): void {
    if (this.pointerStartX === null || this.pointerStartY === null) {
      return;
    }
    const dx = event.clientX - this.pointerStartX;
    const dy = event.clientY - this.pointerStartY;
    this.pointerStartX = null;
    this.pointerStartY = null;

    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) {
        this.nextSlide();
      } else {
        this.previousSlide();
      }
    }
  }
}
