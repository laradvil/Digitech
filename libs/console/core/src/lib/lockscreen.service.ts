import { Service, signal } from '@angular/core';

interface LockScreenWidgetPreferences {
  readonly enabledWidgets: readonly ('active-orders' | 'shift-summary')[];
  readonly showGrid: boolean;
  readonly showGlobe: boolean;
}

@Service()
export class LockScreenService {
  readonly showQueue = signal(true);
  readonly showShiftSummary = signal(true);
  readonly showGrid = signal(true);
  readonly showGlobe = signal(true);

  applyPreferences(preferences: LockScreenWidgetPreferences): void {
    this.showQueue.set(preferences.enabledWidgets.includes('active-orders'));
    this.showShiftSummary.set(
      preferences.enabledWidgets.includes('shift-summary'),
    );
    this.showGrid.set(preferences.showGrid);
    this.showGlobe.set(preferences.showGlobe);
  }
}
