import { Component, computed, inject, input } from '@angular/core';
import { LpContentStore } from '@lp/data-access';
import { HighlightPill, HighlightSlide } from '@lp/domain';

/**
 * Interactive visual preview frame for all 16 highlight pills across Solo,
 * Team (`friends`), and Multi-store (`everyone`) slides.
 */
@Component({
  selector: 'lp-highlight-stage',
  templateUrl: './highlight-stage.html',
  styles: [
    `
      @keyframes lpStageEnter {
        0% {
          opacity: 0;
          transform: translateY(8px) scale(0.98);
        }
        100% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      .lp-stage-enter {
        animation: lpStageEnter 280ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @media (prefers-reduced-motion: reduce) {
        .lp-stage-enter {
          animation: none;
        }
      }
    `,
  ],
})
export class LpHighlightStage {
  readonly content = inject(LpContentStore);
  readonly slide = input.required<HighlightSlide>();
  readonly activePill = input.required<HighlightPill>();
  readonly pinDots = [0, 1, 2, 3, 4, 5] as const;
  readonly isId = computed(() => this.content.locale() === 'id');
  readonly accentGlow = computed(
    () =>
      `radial-gradient(circle at 75% 15%, ${this.slide().accentHex}28, transparent 62%)`,
  );
}
