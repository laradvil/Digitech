import { Directive, computed, input, numberAttribute } from '@angular/core';

/**
 * Applies `pos-anim-card-cascade` with a bounded `--pos-cascade-delay` and
 * respects `prefers-reduced-motion` via `animations.css`.
 */
@Directive({
  selector: '[posCascadeItem]',
  host: {
    class: 'pos-anim-card-cascade',
    '[style.--pos-cascade-delay]': 'cascadeDelay()',
  },
})
export class PosCascadeItemDirective {
  readonly posCascadeItem = input(0, { transform: numberAttribute });
  readonly posCascadeStepMs = input(30, { transform: numberAttribute });
  readonly posCascadeMaxIndex = input(12, { transform: numberAttribute });

  protected readonly cascadeDelay = computed(() => {
    const index = Number.isFinite(this.posCascadeItem())
      ? Math.max(0, this.posCascadeItem())
      : 0;
    const bounded = Math.min(index, this.posCascadeMaxIndex());
    return `${bounded * this.posCascadeStepMs()}ms`;
  });
}
