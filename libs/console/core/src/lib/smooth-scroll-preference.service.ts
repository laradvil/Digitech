import { DOCUMENT } from '@angular/common';
import { effect, inject, Service, signal } from '@angular/core';

const STORAGE_KEY = 'console.uiux.smoothScroll';

@Service()
export class SmoothScrollPreferenceService {
  private readonly doc = inject(DOCUMENT);

  readonly enabled = signal(this.readEnabled());

  constructor() {
    effect(() => this.persistEnabled(this.enabled()));
  }

  setEnabled(enabled: boolean): void {
    this.enabled.set(enabled);
  }

  private readEnabled(): boolean {
    try {
      const value = this.doc.defaultView?.localStorage.getItem(STORAGE_KEY);
      return value === null || value === undefined ? true : value === 'true';
    } catch {
      return true;
    }
  }

  private persistEnabled(enabled: boolean): void {
    try {
      this.doc.defaultView?.localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // Keep the in-memory preference if browser storage is unavailable.
    }
  }
}
