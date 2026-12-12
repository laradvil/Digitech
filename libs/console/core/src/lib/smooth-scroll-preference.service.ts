import { Service, signal } from '@angular/core';

/** Runtime projection of the signed-in user's smooth-scroll preference. */
@Service()
export class SmoothScrollPreferenceService {
  private readonly _enabled = signal(true);
  readonly enabled = this._enabled.asReadonly();

  setEnabled(enabled: boolean): void {
    this._enabled.set(enabled);
  }
}
