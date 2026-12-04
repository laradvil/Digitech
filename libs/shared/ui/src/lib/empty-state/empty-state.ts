import { Component, booleanAttribute, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

import { PosCyberSurfaceDirective } from '../directives/pos-cyber-surface.directive';
import { PosTone, PosToneDirective } from '../directives/pos-tone.directive';
import { StatusBadge } from '../status-badge/status-badge';

/**
 * Consistent Steam Big Picture + Cyberpunk empty or error state container.
 */
@Component({
  selector: 'pos-empty-state',
  templateUrl: './empty-state.html',
  styleUrl: './empty-state.css',
  imports: [MatIcon, PosCyberSurfaceDirective, PosToneDirective, StatusBadge],
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
  readonly icon = input('inbox');
  readonly tone = input<PosTone>('kaya');
  readonly tag = input<string | null>(null);
  readonly brackets = input(true, { transform: booleanAttribute });
}
