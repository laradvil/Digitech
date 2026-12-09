import { Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService } from '@lib/console-core';
import { PosToneDirective } from '@lib/shared-ui-common';

@Component({
  selector: 'pos-orders-bulk-bar',
  templateUrl: './orders-bulk-bar.html',
  styleUrl: './orders-bulk-bar.css',
  imports: [MatButtonModule, MatIcon, PosToneDirective],
})
export class OrdersBulkBar {
  protected readonly i18n = inject(LocalizationService);
  readonly selectedCount = input.required<number>();
  readonly pendingCount = input.required<number>();
  readonly cancelableCount = input.required<number>();
  readonly printableCount = input.required<number>();

  readonly clearSelection = output<void>();
  readonly confirmSelected = output<void>();
  readonly cancelSelected = output<void>();
  readonly printSelected = output<void>();
}
