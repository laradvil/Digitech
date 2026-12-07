import { Service, signal } from '@angular/core';

@Service()
export class SmoothScrollPreferenceService {
  readonly enabled = signal(true);

  setEnabled(enabled: boolean): void {
    this.enabled.set(enabled);
  }
}
