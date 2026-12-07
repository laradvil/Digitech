import { DOCUMENT } from '@angular/common';
import { Service, computed, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';
export type LayoutDensity = 'loose' | 'compact';
export type SemanticAccentName =
  | 'kaya'
  | 'sange'
  | 'yasha'
  | 'radiance'
  | 'dagon';
export type ThemeSeedRole = 'primary' | SemanticAccentName;
export type AccentPresetId = 'default' | 'netrunner' | 'samurai' | 'emerald';

export interface AccentSeedPair {
  readonly light: string;
  readonly dark: string;
}

export type CustomAccentsMap = Partial<Record<ThemeSeedRole, AccentSeedPair>>;

export interface AccentPresetDefinition {
  readonly id: AccentPresetId;
  readonly label: string;
  readonly seeds: Partial<Record<ThemeSeedRole, AccentSeedPair>>;
}

export const ACCENT_PRESETS: Record<AccentPresetId, AccentPresetDefinition> = {
  default: {
    id: 'default',
    label: 'Cyber Terminal (Default)',
    seeds: {},
  },
  netrunner: {
    id: 'netrunner',
    label: 'Netrunner Violet',
    seeds: {
      primary: { light: '#6d28d9', dark: '#a855f7' },
      kaya: { light: '#0284c7', dark: '#22d3ee' },
      sange: { light: '#c2410c', dark: '#fb923c' },
    },
  },
  samurai: {
    id: 'samurai',
    label: 'Samurai Crimson',
    seeds: {
      primary: { light: '#be123c', dark: '#ff3b6b' },
      sange: { light: '#ea580c', dark: '#ff9248' },
      kaya: { light: '#0369a1', dark: '#38bdf8' },
    },
  },
  emerald: {
    id: 'emerald',
    label: 'Bio-Grid Emerald',
    seeds: {
      primary: { light: '#0f766e', dark: '#22e58b' },
      yasha: { light: '#15803d', dark: '#4ade80' },
      kaya: { light: '#0284c7', dark: '#38bdf8' },
    },
  },
};

const ALL_SEED_ROLES: readonly ThemeSeedRole[] = [
  'primary',
  'kaya',
  'sange',
  'yasha',
  'radiance',
  'dagon',
];

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function isValidHex(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

/**
 * Single source of truth for appearance (`light | dark | system`), layout
 * density (`loose | compact`), and runtime customizable accent seeds.
 *
 * Drives on `<html>`:
 *  - `.dark` class (`color-scheme: dark`, Tailwind `dark:` variant)
 *  - `data-density="loose | compact"` (density spacing/radii/Material density)
 *  - `--pos-seed-<role>-{light,dark}` CSS custom properties when customized
 */
@Service()
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly systemDark = signal(false);

  readonly mode = signal<ThemeMode>('system');
  readonly density = signal<LayoutDensity>('loose');
  readonly accentPreset = signal<AccentPresetId>('default');
  readonly customAccents = signal<CustomAccentsMap>({});

  readonly resolved = computed<'light' | 'dark'>(() => {
    const mode = this.mode();
    if (mode === 'system') {
      return this.systemDark() ? 'dark' : 'light';
    }
    return mode;
  });

  readonly isDarkMode = computed(() => this.resolved() === 'dark');
  readonly isCompact = computed(() => this.density() === 'compact');
  readonly isLoose = computed(() => this.density() === 'loose');

  readonly effectiveAccentSeeds = computed<CustomAccentsMap>(() => {
    const presetSeeds = ACCENT_PRESETS[this.accentPreset()].seeds;
    const custom = this.customAccents();
    return {
      ...presetSeeds,
      ...custom,
    };
  });

  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
  }

  toggle(): void {
    this.mode.set(this.resolved() === 'dark' ? 'light' : 'dark');
  }

  setDensity(density: LayoutDensity): void {
    this.density.set(density);
  }

  toggleDensity(): void {
    this.density.set(this.density() === 'loose' ? 'compact' : 'loose');
  }

  setAccentPreset(preset: AccentPresetId): void {
    this.accentPreset.set(preset);
  }

  setCustomAccent(role: ThemeSeedRole, pair: AccentSeedPair | string): void {
    const normalized: AccentSeedPair | null =
      typeof pair === 'string'
        ? isValidHex(pair)
          ? { light: pair.trim(), dark: pair.trim() }
          : null
        : isValidHex(pair.light) && isValidHex(pair.dark)
          ? { light: pair.light.trim(), dark: pair.dark.trim() }
          : null;

    if (!normalized) {
      return;
    }

    this.customAccents.update((current) => ({
      ...current,
      [role]: normalized,
    }));
  }

  clearCustomAccent(role: ThemeSeedRole): void {
    this.customAccents.update((current) => {
      if (!(role in current)) {
        return current;
      }
      const next = { ...current };
      delete next[role];
      return next;
    });
  }

  resetAccents(): void {
    this.accentPreset.set('default');
    this.customAccents.set({});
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
      this.doc.documentElement.dataset['density'] = this.density();
    });

    effect(() => {
      const rootStyle = this.doc.documentElement.style;
      const seeds = this.effectiveAccentSeeds();
      for (const role of ALL_SEED_ROLES) {
        const pair = seeds[role];
        const lightProp = `--pos-seed-${role}-light`;
        const darkProp = `--pos-seed-${role}-dark`;
        if (pair) {
          rootStyle.setProperty(lightProp, pair.light);
          rootStyle.setProperty(darkProp, pair.dark);
        } else {
          rootStyle.removeProperty(lightProp);
          rootStyle.removeProperty(darkProp);
        }
      }
    });

  }
}
