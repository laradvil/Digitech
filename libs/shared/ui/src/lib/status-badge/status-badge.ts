import { Component, booleanAttribute, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

import {
  PosTone,
  PosToneDirective,
  PosToneVariant,
} from '../directives/pos-tone.directive';

export type StatusBadgeSize = 'sm' | 'md';

/**
 * Semantic telemetry/status pill powered by `PosToneDirective`.
 * Supports optional pulsing dot, leading icon, `label` input, or projected content.
 */
@Component({
  selector: 'pos-status-badge',
  templateUrl: './status-badge.html',
  styleUrl: './status-badge.css',
  imports: [MatIcon, PosToneDirective],
})
export class StatusBadge {
  readonly tone = input<PosTone>('kaya');
  readonly variant = input<PosToneVariant>('soft');
  readonly label = input<string | null>(null);
  readonly icon = input<string | null>(null);
  readonly pulse = input(false, { transform: booleanAttribute });
  readonly size = input<StatusBadgeSize>('sm');
}
