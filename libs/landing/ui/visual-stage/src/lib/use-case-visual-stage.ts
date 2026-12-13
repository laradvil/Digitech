import { Component, computed, inject, input } from '@angular/core';
import { LpContentStore } from '@lp/data-access';
import { UseCaseItem } from '@lp/domain';

/**
 * Interactive 7-vignette visual stage synchronized with the active
 * `LandingPossibilitiesSection` use case.
 */
@Component({
  selector: 'ui-use-case-visual-stage',
  templateUrl: './use-case-visual-stage.html',
  styles: [
    `
      @keyframes uiUcEnter {
        0% {
          opacity: 0;
          transform: translateY(6px) scale(0.985);
        }
        100% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      .ui-uc-enter {
        animation: uiUcEnter 280ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @media (prefers-reduced-motion: reduce) {
        .ui-uc-enter {
          animation: none;
        }
      }
    `,
  ],
})
export class UiUseCaseVisualStage {
  private readonly content = inject(LpContentStore);
  readonly item = input.required<UseCaseItem>();
  protected readonly isId = computed(() => this.content.locale() === 'id');
  protected readonly accentGlow = computed(
    () =>
      `radial-gradient(circle at 72% 18%, ${this.item().accentHex}29, transparent 64%)`,
  );
}
