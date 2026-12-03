import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { BreakpointService, RouteTransitionService } from '@lib/console-core';
import { SimpleTabs, TabOptions } from '@lib/console-ui-simple-tabs';
import { ViewLayout } from '@lib/shared-domain';

@Component({
  selector: 'pos-console-feature-orders',
  templateUrl: './orders.page.html',
  styleUrl: './orders.page.css',
  encapsulation: ViewEncapsulation.None,
  imports: [MatButton, MatIconButton, MatIcon, SimpleTabs],
})
export class OrdersPage {
  readonly bp = inject(BreakpointService);
  readonly transitions = inject(RouteTransitionService);
  readonly viewLayout = signal<ViewLayout>('grid');
  readonly tabOptions: TabOptions = [
    { label: 'Grid', value: 'grid', icon: 'grid_view' },
    { label: 'Compact', value: 'compact', icon: 'table_rows' },
  ];

  protected toggleLayout(): void {
    this.transitions.run(() =>
      this.viewLayout.update((x) => {
        return x === 'compact' ? 'grid' : 'compact';
      }),
    );
  }

  refreshOrders(): void {
    // TODO:
  }
}
