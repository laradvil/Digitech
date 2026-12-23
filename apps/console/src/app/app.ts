import { NgComponentOutlet } from '@angular/common';
import { Component, inject, signal, Type } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DEV_TESTING_PANEL_REGISTRATION } from '@console/data-access';

@Component({
  selector: 'pos-root',
  imports: [NgComponentOutlet, RouterOutlet],
  template: `
    <router-outlet />
    <ng-container *ngComponentOutlet="devTestingPanel()" />
  `,
})
export class App {
  /**
   * Dev-only testing panel (null in production builds): the mock data
   * providers register the loader; production configs never do, so the
   * token falls back to its disabled factory registration.
   */
  private readonly devTestingPanelRegistration = inject(
    DEV_TESTING_PANEL_REGISTRATION,
  );

  protected readonly devTestingPanel = signal<Type<unknown> | null>(null);

  constructor() {
    if (this.devTestingPanelRegistration.enabled) {
      void this.devTestingPanelRegistration.load().then((panel) => {
        if (panel) this.devTestingPanel.set(panel);
      });
    }
  }
}
