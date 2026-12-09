import { Component, input } from '@angular/core';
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
}
