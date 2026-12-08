import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  LandingContentStore,
  LandingHighlightPill,
  LandingHighlightSlide,
} from '@lib/landing-data-access';

/**
 * Interactive visual preview frame for all 16 highlight pills across Solo,
 * Team (`friends`), and Multi-store (`everyone`) slides.
 */
@Component({
  selector: 'pos-landing-highlight-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-highlight-stage.html',
  styleUrl: './landing-highlight-stage.css',
})
export class LandingHighlightStage {
  private readonly content = inject(LandingContentStore);
  readonly slide = input.required<LandingHighlightSlide>();
  readonly activePill = input.required<LandingHighlightPill>();

  protected readonly accentGlow = computed(
    () =>
      `radial-gradient(circle at 75% 15%, ${this.slide().accentHex}28, transparent 62%)`,
  );

  protected readonly pinDots = [0, 1, 2, 3, 4, 5] as const;
  protected readonly isId = computed(() => this.content.locale() === 'id');
}
