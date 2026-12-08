import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LandingContentStore, LandingUseCaseItem } from '@lib/landing-data-access';

/**
 * Interactive 7-vignette visual stage synchronized with the active
 * `LandingPossibilitiesSection` use case.
 */
@Component({
  selector: 'pos-landing-use-case-visual-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-use-case-visual-stage.html',
  styleUrl: './landing-use-case-visual-stage.css',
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
