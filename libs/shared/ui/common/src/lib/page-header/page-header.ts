import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

import { PosTone, PosToneDirective } from '../directives/pos-tone.directive';
import { StatusBadge } from '../status-badge/status-badge';

/**
 * Mobile-first cyberpunk page header with telemetry tag, title, subtitle,
 * optional `[posPageStats]` strip, and `[posPageActions]` slot.
 */
@Component({
  selector: 'pos-page-header',
  templateUrl: './page-header.html',
  styleUrl: './page-header.css',
  imports: [MatIcon, PosToneDirective, StatusBadge],
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly tag = input<string | null>(null);
  readonly tagTone = input<PosTone>('kaya');
  readonly icon = input<string | null>(null);
}
