import { Component, computed, inject, input } from '@angular/core';
import { LandingContentStore, LandingUseCaseItem } from '@lib/landing-domain';

/**
 * Interactive 7-vignette visual stage synchronized with the active
 * `LandingPossibilitiesSection` use case.
 */
@Component({
  selector: 'pos-landing-use-case-visual-stage',
  templateUrl: './landing-use-case-visual-stage.html',
  styles: [
    `
      @keyframes posLandingUcEnter {
        0% {
          opacity: 0;
          transform: translateY(6px) scale(0.985);
        }
        100% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      .pos-landing-uc-enter {
        animation: posLandingUcEnter 280ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @media (prefers-reduced-motion: reduce) {
        .pos-landing-uc-enter {
          animation: none;
        }
      }
    `,
  ],
})
export class LandingUseCaseVisualStage {
  private readonly content = inject(LandingContentStore);
  readonly item = input.required<LandingUseCaseItem>();
  protected readonly isId = computed(() => this.content.locale() === 'id');
  protected readonly accentGlow = computed(
    () =>
      `radial-gradient(circle at 72% 18%, ${this.item().accentHex}29, transparent 64%)`,
  );
}
