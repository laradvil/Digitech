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
import { RouterLink } from '@angular/router';
import { LandingUseCases } from '@lib/landing-domain';

import { LandingRevealDirective } from '../../directives/landing-reveal.directive';
import { LandingMarqueeEyebrow } from '../landing-marquee-eyebrow/landing-marquee-eyebrow';
import { LandingUseCaseVisualStage } from '../landing-use-case-visual-stage/landing-use-case-visual-stage';

const USE_CASE_STEP_MS = 4800;

/**
 * Possibilities (`#use-cases`) section featuring a marquee eyebrow, masked headline,
 * 7-item vertical-progress accordion, and a desktop sticky interactive visual stage.
 */
@Component({
  selector: 'pos-landing-possibilities-section',
  imports: [
    RouterLink,
    LandingMarqueeEyebrow,
    LandingUseCaseVisualStage,
    LandingRevealDirective,
  ],
  templateUrl: './landing-possibilities-section.html',
  styles: [
    `
      @keyframes posLandingUcProgressFill {
        0% {
          transform: scaleY(0);
        }
        100% {
          transform: scaleY(1);
        }
      }
      .pos-landing-uc-progress {
        transform-origin: top center;
        transform: scaleY(1);
      }
      .pos-landing-uc-progress.is-animating {
        animation: posLandingUcProgressFill var(--pos-uc-duration, 4800ms)
          linear forwards;
      }
      .pos-landing-uc-panel {
        display: grid;
        grid-template-rows: 0fr;
        transition: grid-template-rows 280ms cubic-bezier(0.16, 1, 0.3, 1);
      }
      .pos-landing-uc-panel[data-open='true'] {
        grid-template-rows: 1fr;
      }
      @media (prefers-reduced-motion: reduce) {
        .pos-landing-uc-progress.is-animating {
          animation: none;
          transform: scaleY(1);
        }
        .pos-landing-uc-panel {
          transition: none;
        }
      }
    `,
  ],
})
export class LandingPossibilitiesSection {
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sectionRoot =
    viewChild<ElementRef<HTMLElement>>('sectionRoot');

  readonly useCases = input.required<LandingUseCases>();

  protected readonly stepDurationMs = USE_CASE_STEP_MS;
  protected readonly activeIndex = signal(0);
  protected readonly userPaused = signal(false);
  protected readonly listHovered = signal(false);
  protected readonly listFocused = signal(false);
  protected readonly inView = signal(false);
  protected readonly reducedMotion = signal(false);

  protected readonly autoStepping = computed(
    () =>
      this.inView() &&
      !this.userPaused() &&
      !this.listHovered() &&
      !this.listFocused() &&
      !this.reducedMotion(),
  );

  protected readonly activeItem = computed(() => {
    const items = this.useCases().items;
    return items[this.activeIndex()] ?? items[0];
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.autoStepping()) {
        return;
      }
      const win = this.doc.defaultView;
      if (!win) {
        return;
      }
      const count = this.useCases().items.length;
      if (count === 0) {
        return;
      }

      const currentIdx = this.activeIndex();
      const timer = win.setTimeout(() => {
        this.activeIndex.set((currentIdx + 1) % count);
      }, USE_CASE_STEP_MS);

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

  protected selectItem(index: number): void {
    this.activeIndex.set(index);
    this.userPaused.set(true);
  }

  protected resumeCycle(): void {
    this.userPaused.set(false);
  }

  protected onListFocusOut(event: FocusEvent): void {
    const container = event.currentTarget as HTMLElement | null;
    const nextTarget = event.relatedTarget as Node | null;
    if (!container || !nextTarget || !container.contains(nextTarget)) {
      this.listFocused.set(false);
    }
  }

  protected routePath(href: string): string {
    return href.split('#')[0] || '/use-cases';
  }

  protected routeFragment(href: string): string | undefined {
    const fragment = href.split('#')[1];
    return fragment || undefined;
  }
}
