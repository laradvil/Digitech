import { Service, signal } from '@angular/core';

@Service()
export class LayoutSmoothScroll {
  readonly enabled = signal(true);
  setEnabled(enabled: boolean): void {
    this.enabled.set(enabled);
  }
}
