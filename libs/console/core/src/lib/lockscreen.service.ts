import { effect, Service, signal } from '@angular/core';

@Service()
export class LockScreenService {
  readonly showQueue = signal(this.read('showQueue', true));
  readonly showShiftSummary = signal(this.read('showShiftSummary', true));
  readonly showGrid = signal(this.read('showGrid', true));
  readonly showGlobe = signal(this.read('showGlobe', true));

  constructor() {
    effect(() => this.persist('showQueue', this.showQueue()));
    effect(() => this.persist('showShiftSummary', this.showShiftSummary()));
    effect(() => this.persist('showGrid', this.showGrid()));
    effect(() => this.persist('showGlobe', this.showGlobe()));
  }

  private read(key: string, fallback: boolean): boolean {
    const value = localStorage.getItem(`console.lockscreen.${key}`);
    return value === null ? fallback : value === 'true';
  }

  private persist(key: string, value: boolean): void {
    localStorage.setItem(`console.lockscreen.${key}`, String(value));
  }
}
