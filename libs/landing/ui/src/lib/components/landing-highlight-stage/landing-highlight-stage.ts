import { Component, computed, inject, input } from '@angular/core';
import {
  LandingContentStore,
  LandingHighlightPill,
  LandingHighlightSlide,
} from '@lib/landing-domain';

/**
 * Interactive visual preview frame for all 16 highlight pills across Solo,
 * Team (`friends`), and Multi-store (`everyone`) slides.
 */
@Component({
  selector: 'pos-landing-highlight-stage',
  templateUrl: './landing-highlight-stage.html',
  styles: [
    `
      @keyframes posLandingStageEnter {
        0% {
          opacity: 0;
          transform: translateY(8px) scale(0.98);
        }
        100% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      .pos-landing-stage-enter {
        animation: posLandingStageEnter 280ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @media (prefers-reduced-motion: reduce) {
        .pos-landing-stage-enter {
          animation: none;
        }
      }
    `,
  ],
})
export class LandingHighlightStage {
  readonly content = inject(LandingContentStore);
  readonly slide = input.required<LandingHighlightSlide>();
  readonly activePill = input.required<LandingHighlightPill>();
  readonly pinDots = [0, 1, 2, 3, 4, 5] as const;
  readonly isId = computed(() => this.content.locale() === 'id');
  readonly accentGlow = computed(
    () =>
      `radial-gradient(circle at 75% 15%, ${this.slide().accentHex}28, transparent 62%)`,
  );
}
