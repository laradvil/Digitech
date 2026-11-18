import { Service, signal } from '@angular/core';

@Service()
export class LockScreenService {
  readonly showQueue = signal(true);
  readonly showShiftSummary = signal(true);
  readonly showGrid = signal(true);
  readonly showGlobe = signal(true);
}
