import { Service, signal } from '@angular/core';

@Service()
export class GlassViewService {
  readonly enabled = signal(true);

  setEnabled(enabled: boolean): void {
    this.enabled.set(enabled);
  }
}
