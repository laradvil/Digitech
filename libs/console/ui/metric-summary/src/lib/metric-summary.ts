import { Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import {
  PosCascadeItemDirective,
  PosCyberSurfaceDirective,
  PosToneDirective,
  type PosTone,
} from '@lib/shared-ui-common';

export interface MetricSummaryItem {
  readonly label: string;
  readonly value: string;
  readonly icon: string;
  readonly tone: PosTone;
}

@Component({
  selector: 'pos-console-ui-metric-summary',
  templateUrl: './metric-summary.html',
  styleUrl: './metric-summary.css',
  imports: [
    MatCardModule,
    MatIconModule,
    PosCascadeItemDirective,
    PosCyberSurfaceDirective,
    PosToneDirective,
  ],
})
export class MetricSummary {
  readonly title = input.required<string>();
  readonly periodLabel = input.required<string>();
  readonly metrics = input.required<readonly MetricSummaryItem[]>();
  readonly columns = input<3 | 4>(3);
  readonly loading = input(false);
  readonly placeholderCount = input<number>();
  protected readonly placeholderItems = computed(() => {
    const count =
      this.placeholderCount() ?? (this.metrics().length || this.columns());
    const safeCount = Math.max(0, Math.min(24, count));
    return Array.from({ length: safeCount }, (_, index) => index);
  });
}
