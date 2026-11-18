import { DOCUMENT } from '@angular/common';
import { Service, computed, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme-mode';

/**
 * Single source of truth for light/dark mode.
 *
 * It toggles the `dark` class on <html>. That one class drives:
 *  - Material: `html.dark { color-scheme: dark }` (see material-theme.scss)
 *  - Tailwind: `@custom-variant dark (&:where(.dark, .dark *))` (see styles.css)
 *
 * "system" follows the OS preference live.
 */
@Service()
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly systemDark = signal(false);

  readonly mode = signal<ThemeMode>(this.readStoredMode());

  readonly resolved = computed<'light' | 'dark'>(() => {
    const mode = this.mode();
    if (mode === 'system') {
      return this.systemDark() ? 'dark' : 'light';
    }
    return mode;
  });

  readonly isDarkMode = computed(() => this.resolved() === 'dark');

  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
  }

  toggle(): void {
    this.mode.set(this.resolved() === 'dark' ? 'light' : 'dark');
  }

  private readStoredMode(): ThemeMode {
    try {
      const stored = this.doc.defaultView?.localStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark' || stored === 'system') {
        return stored;
      }
    } catch {
      // ignore
    }
    return 'system';
  }

  constructor() {
    const query = this.doc.defaultView?.matchMedia(
      '(prefers-color-scheme: dark)',
    );
    if (query) {
      this.systemDark.set(query.matches);
      query.addEventListener('change', (event) =>
        this.systemDark.set(event.matches),
      );
    }

    effect(() => {
      this.doc.documentElement.classList.toggle(
        'dark',
        this.resolved() === 'dark',
      );
    });

    effect(() => {
      const mode = this.mode();
      try {
        this.doc.defaultView?.localStorage.setItem(STORAGE_KEY, mode);
      } catch {
        // Storage can be unavailable (private mode); the theme still works.
      }
    });
  }
}
