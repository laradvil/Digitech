import { Component, computed, input, numberAttribute } from '@angular/core';
import { MatProgressSpinner } from '@angular/material/progress-spinner';

import { PosCyberSurfaceDirective } from '../directives/pos-cyber-surface.directive';
import { PosTone, PosToneDirective } from '../directives/pos-tone.directive';

export type LoadingStateVariant = 'cards' | 'rows' | 'spinner';

/**
 * Consistent Steam Big Picture + Cyberpunk skeleton / spinner loading state.
 */
@Component({
  selector: 'pos-loading-state',
  templateUrl: './loading-state.html',
  styleUrl: './loading-state.css',
  imports: [MatProgressSpinner, PosCyberSurfaceDirective, PosToneDirective],
})
export class LoadingState {
  readonly variant = input<LoadingStateVariant>('cards');
  readonly count = input(6, { transform: numberAttribute });
  readonly label = input('Loading telemetry...');
  readonly tone = input<PosTone>('kaya');

  protected readonly placeholders = computed(() => {
    const size = Number.isFinite(this.count())
      ? Math.max(1, Math.min(24, this.count()))
      : 6;
    return Array.from({ length: size }, (_, i) => i);
  });
}
