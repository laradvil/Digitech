import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { LandingContentStore, LandingHowItWorksStep } from '@lib/landing-data-access';

const PIN_SLOTS = [0, 1, 2, 3, 4, 5] as const;

const INSTALL_CURSOR_POSITIONS = [
  'translate(88px, 112px)',
  'translate(190px, 64px)',
  'translate(88px, 142px)',
  'translate(190px, 196px)',
] as const;

const ORDER_CURSOR_POSITIONS = [
  'translate(14px, 68px)',
  'translate(148px, 28px)',
  'translate(162px, 38px)',
  'translate(162px, 38px)',
] as const;

const REPORT_CURSOR_POSITIONS = [
  'translate(22px, 34px)',
  'translate(84px, 68px)',
  'translate(96px, 56px)',
  'translate(96px, 56px)',
] as const;

/**
 * Viewport-aware looping micro-scenes for the 3-step How It Works cards.
 * Pauses automatically outside the viewport and settles on a resolved
 * static frame under `prefers-reduced-motion: reduce`.
 */
@Component({
  selector: 'pos-landing-how-it-works-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-how-it-works-scene.html',
  styleUrl: './landing-how-it-works-scene.css',
})
export class LandingHowItWorksScene {
  private readonly doc = inject(DOCUMENT);
  private readonly content = inject(LandingContentStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sceneRoot = viewChild<ElementRef<HTMLElement>>('sceneRoot');

  readonly sceneKey = input.required<LandingHowItWorksStep['sceneKey']>();
  protected readonly pinSlots = PIN_SLOTS;
  protected readonly isId = computed(() => this.content.locale() === 'id');
  protected readonly beat = signal(0);
  protected readonly inView = signal(false);
  protected readonly reducedMotion = signal(false);

  protected readonly installCursorTransform = computed(
    () => INSTALL_CURSOR_POSITIONS[this.beat()] ?? INSTALL_CURSOR_POSITIONS[2],
  );
  protected readonly inviteCursorTransform = computed(
    () => ORDER_CURSOR_POSITIONS[this.beat()] ?? ORDER_CURSOR_POSITIONS[2],
  );
  protected readonly reportCursorTransform = computed(
    () => REPORT_CURSOR_POSITIONS[this.beat()] ?? REPORT_CURSOR_POSITIONS[2],
  );

  constructor() {
    afterNextRender(() => {
      const win = this.doc.defaultView;
      if (!win) {
        return;
      }

      const mediaQuery = win.matchMedia('(prefers-reduced-motion: reduce)');
      const applyReducedMotion = (matches: boolean): void => {
        this.reducedMotion.set(matches);
        if (matches) {
          this.beat.set(2);
        }
      };

      applyReducedMotion(mediaQuery.matches);
      const onMediaChange = (event: MediaQueryListEvent): void => {
        applyReducedMotion(event.matches);
      };
      mediaQuery.addEventListener('change', onMediaChange);

      const rootEl = this.sceneRoot()?.nativeElement;
      let observer: IntersectionObserver | null = null;
      if (rootEl && typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(
          (entries) => {
            this.inView.set(entries.some((entry) => entry.isIntersecting));
          },
          { threshold: 0.15 },
        );
        observer.observe(rootEl);
      } else {
        this.inView.set(true);
      }

      const timer = win.setInterval(() => {
        if (this.inView() && !this.reducedMotion()) {
          this.beat.update((prev) => (prev + 1) % 4);
        }
      }, 1450);

      this.destroyRef.onDestroy(() => {
        win.clearInterval(timer);
        observer?.disconnect();
        mediaQuery.removeEventListener('change', onMediaChange);
      });
    });
  }
}
