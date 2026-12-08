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
import { LandingContentStore, LandingHeroPersona } from '@lib/landing-data-access';

export interface StageProductCard {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly price: string;
  readonly stock: number;
  readonly image: string;
}

const STAGE_ITEMS: readonly StageProductCard[] = [
  { id: 'nasi-goreng', sku: 'P-001', name: 'Nasi Goreng Spesial', price: 'Rp 25.000', stock: 40, image: '🍛' },
  { id: 'meat-ball-ramen', sku: 'P-002', name: 'Meat Ball Ramen', price: 'Rp 20.000', stock: 35, image: '🍜' },
  { id: 'ayam-geprek', sku: 'P-003', name: 'Ayam Geprek', price: 'Rp 22.000', stock: 30, image: '🌶️' },
];

/**
 * Dual-persona live narrative stage modeled after `getspot.live`'s HeroStage:
 * illustrates two connected users interacting across synchronized viewports.
 */
@Component({
  selector: 'pos-landing-hero-story-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-hero-story-stage.html',
  styleUrl: './landing-hero-story-stage.css',
})
export class LandingHeroStoryStage {
  private readonly content = inject(LandingContentStore);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly stageRoot = viewChild<ElementRef<HTMLElement>>('stageRoot');

  readonly personas = input.required<
    readonly [LandingHeroPersona, LandingHeroPersona]
  >();
  readonly caption = input.required<string>();
  readonly stageAriaLabel = input.required<string>();

  protected readonly items = STAGE_ITEMS;
  protected readonly isId = computed(() => this.content.locale() === 'id');
  protected readonly step = signal(0);
  protected readonly paused = signal(false);
  protected readonly reducedMotion = signal(false);

  protected readonly ben = computed(() => this.personas()[0]);
  protected readonly jane = computed(() => this.personas()[1]);

  protected readonly activeStatusNote = computed(() => {
    const s = this.step();
    if (s <= 1) {
      return this.ben().statusNote;
    }
    return this.jane().statusNote;
  });

  protected readonly benCursorPos = computed(() => {
    switch (this.step()) {
      case 0:
        return 'translate(18%, 26%)';
      case 1:
        return 'translate(52%, 44%)';
      default:
        return 'translate(54%, 48%)';
    }
  });

  protected readonly janeCursorPos = computed(() => {
    switch (this.step()) {
      case 0:
      case 1:
        return 'translate(74%, 18%)';
      case 2:
        return 'translate(48%, 50%)';
      default:
        return 'translate(58%, 42%)';
    }
  });

  constructor() {
    afterNextRender(() => {
      const win = this.doc.defaultView;
      if (!win) {
        return;
      }

      const isReduced = win.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      this.reducedMotion.set(isReduced);
      if (isReduced) {
        this.step.set(2);
        this.paused.set(true);
        return;
      }

      let inView = true;
      const rootEl = this.stageRoot()?.nativeElement;
      let observer: IntersectionObserver | null = null;
      if (rootEl && typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(
          (entries) => {
            inView = entries.some((entry) => entry.isIntersecting);
          },
          { threshold: 0.1 },
        );
        observer.observe(rootEl);
      }

      const timer = win.setInterval(() => {
        if (!this.paused() && inView) {
          this.step.update((prev) => (prev + 1) % 4);
        }
      }, 2400);

      this.destroyRef.onDestroy(() => {
        win.clearInterval(timer);
        observer?.disconnect();
      });
    });
  }

  protected togglePause(): void {
    this.paused.update((v) => !v);
  }

  protected replay(): void {
    this.step.set(0);
    if (!this.reducedMotion()) {
      this.paused.set(false);
    }
  }
}
