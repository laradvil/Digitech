import { InjectionToken, Provider } from '@angular/core';

export type ScrollRulerSide = 'left' | 'right';
export type ScrollRulerReveal =
  | 'always'
  | 'hover'
  | 'scroll'
  | 'hover-or-scroll';
export type ScrollRulerReadoutMode = 'percent' | 'chapter' | 'both' | 'none';
export type ScrollRulerChapterLabels = 'always' | 'active' | 'hover' | 'never';
export type ScrollRulerChapterStyle = 'notch' | 'dot' | 'bracket';

export interface ScrollRulerChapterItem {
  readonly id?: string;
  readonly label: string;
  /** Target element, CSS selector, or pixel offset from top. */
  readonly target: HTMLElement | string | number;
}

export interface ScrollRulerResolvedChapter {
  readonly id: string;
  readonly index: number;
  readonly label: string;
  readonly offsetTop: number;
  readonly progress: number;
  readonly element?: HTMLElement;
}

export interface ScrollRulerChapterChangeEvent {
  readonly chapter: ScrollRulerResolvedChapter | null;
  readonly previous: ScrollRulerResolvedChapter | null;
  readonly index: number;
  readonly total: number;
}

export interface ScrollRulerRootOptions {
  readonly side?: ScrollRulerSide;
  readonly reveal?: ScrollRulerReveal;
  readonly idleDelayMs?: number;
  readonly hitWidth?: string;
  readonly hideOnTouch?: boolean;
}

export interface ScrollRulerScaleOptions {
  readonly divisions?: number;
  readonly majorEvery?: number;
  readonly midEvery?: number;
  readonly showLabels?: boolean;
  readonly labelEvery?: number;
  readonly formatLabel?: (percent: number) => string;
}

export interface ScrollRulerReadoutOptions {
  readonly mode?: ScrollRulerReadoutMode;
  readonly digits?: number;
  readonly suffix?: string;
  readonly flipAboveAt?: number;
}

export interface ScrollRulerInteractionOptions {
  readonly wheel?: boolean;
  readonly drag?: boolean;
  readonly keyboard?: boolean;
  readonly ghost?: boolean;
  readonly smooth?: boolean;
  readonly dragThreshold?: number;
  readonly keyStep?: number;
  readonly pageFactor?: number;
}

export type ScrollRulerKeyModifier = 'alt' | 'ctrl' | 'meta' | 'shift' | 'none';

export interface ScrollRulerChaptersOptions {
  readonly enabled?: boolean;
  readonly selector?: string;
  readonly labelAttribute?: string;
  readonly labels?: ScrollRulerChapterLabels;
  readonly style?: ScrollRulerChapterStyle;
  readonly formatLabel?: (
    chapter: ScrollRulerResolvedChapter,
    total: number,
  ) => string;
  readonly activationPoint?: number;
  readonly scrollMargin?: number;
  readonly snapRadius?: number;
  readonly keyboardJump?: boolean;
  readonly nextChapterKey?: string;
  readonly previousChapterKey?: string;
  readonly jumpModifier?: ScrollRulerKeyModifier;
  readonly toggleKey?: string;
  readonly toggleModifier?: ScrollRulerKeyModifier;
  readonly ignoreSelectors?: readonly string[];
  readonly ignoreEditable?: boolean;
  readonly ignoreRepeat?: boolean;
  readonly preventDefault?: boolean;
  readonly lastAtEnd?: boolean;
}

export interface ScrollRulerConfig {
  readonly root?: ScrollRulerRootOptions;
  readonly scale?: ScrollRulerScaleOptions;
  readonly readout?: ScrollRulerReadoutOptions;
  readonly interaction?: ScrollRulerInteractionOptions;
  readonly chapters?: ScrollRulerChaptersOptions;
}

export interface ResolvedScrollRulerConfig {
  readonly root: Required<ScrollRulerRootOptions>;
  readonly scale: Required<ScrollRulerScaleOptions>;
  readonly readout: Required<ScrollRulerReadoutOptions>;
  readonly interaction: Required<ScrollRulerInteractionOptions>;
  readonly chapters: Required<ScrollRulerChaptersOptions>;
}

export const DEFAULT_SCROLL_RULER_CONFIG: ResolvedScrollRulerConfig = {
  root: {
    side: 'right',
    reveal: 'hover-or-scroll',
    idleDelayMs: 900,
    hitWidth: '1.5rem',
    hideOnTouch: true,
  },
  scale: {
    divisions: 100,
    majorEvery: 10,
    midEvery: 5,
    showLabels: true,
    labelEvery: 10,
    formatLabel: (pct: number) => String(Math.round(pct)).padStart(2, '0'),
  },
  readout: {
    mode: 'percent',
    digits: 3,
    suffix: '%',
    flipAboveAt: 0.94,
  },
  interaction: {
    wheel: true,
    drag: true,
    keyboard: true,
    ghost: true,
    smooth: true,
    dragThreshold: 4,
    keyStep: 48,
    pageFactor: 0.85,
  },
  chapters: {
    enabled: true,
    selector: '',
    labelAttribute: 'data-ruler-label',
    labels: 'active',
    style: 'notch',
    formatLabel: (ch, total) =>
      `${String(ch.index).padStart(String(Math.max(total, 1)).length, '0')}/${ch.label}`,
    activationPoint: 0.35,
    scrollMargin: 0,
    snapRadius: 0.03,
    keyboardJump: true,
    nextChapterKey: 'ArrowDown',
    previousChapterKey: 'ArrowUp',
    jumpModifier: 'alt',
    toggleKey: '',
    toggleModifier: 'alt',
    ignoreSelectors: [
      'input',
      'textarea',
      'select',
      '[contenteditable=""]',
      '[contenteditable="true"]',
      '[data-ruler-ignore-keys]',
    ],
    ignoreEditable: true,
    ignoreRepeat: true,
    preventDefault: true,
    lastAtEnd: true,
  },
};

export const SCROLL_RULER_PRESETS = {
  classic: {
    root: { reveal: 'hover-or-scroll', side: 'right' },
    scale: {
      divisions: 100,
      majorEvery: 10,
      midEvery: 5,
      showLabels: true,
      labelEvery: 10,
    },
    readout: { mode: 'percent', suffix: '%' },
    chapters: { style: 'notch', labels: 'hover' },
  } satisfies ScrollRulerConfig,
  minimal: {
    root: { reveal: 'scroll', hitWidth: '1.25rem' },
    scale: { divisions: 40, majorEvery: 20, midEvery: 10, showLabels: false },
    readout: { mode: 'percent', suffix: '%' },
    chapters: { style: 'dot', labels: 'active' },
  } satisfies ScrollRulerConfig,
  editorial: {
    root: { reveal: 'always', side: 'right' },
    scale: {
      divisions: 50,
      majorEvery: 10,
      midEvery: 5,
      showLabels: true,
      labelEvery: 10,
    },
    readout: { mode: 'both', suffix: '' },
    chapters: { style: 'bracket', labels: 'active', activationPoint: 0.35 },
  } satisfies ScrollRulerConfig,
  technical: {
    root: { reveal: 'always', side: 'right', hitWidth: '1.75rem' },
    scale: {
      divisions: 100,
      majorEvery: 10,
      midEvery: 5,
      showLabels: true,
      labelEvery: 10,
    },
    readout: { mode: 'both', suffix: '%' },
    chapters: { style: 'notch', labels: 'always', snapRadius: 0.035 },
  } satisfies ScrollRulerConfig,
} as const;

export const SCROLL_RULER_CONFIG = new InjectionToken<ScrollRulerConfig>(
  'SCROLL_RULER_CONFIG',
);

export function mergeScrollRulerConfig(
  provided: ScrollRulerConfig | null | undefined,
  override: ScrollRulerConfig | null | undefined,
): ResolvedScrollRulerConfig {
  const base = DEFAULT_SCROLL_RULER_CONFIG;
  return {
    root: {
      ...base.root,
      ...provided?.root,
      ...override?.root,
    },
    scale: {
      ...base.scale,
      ...provided?.scale,
      ...override?.scale,
    },
    readout: {
      ...base.readout,
      ...provided?.readout,
      ...override?.readout,
    },
    interaction: {
      ...base.interaction,
      ...provided?.interaction,
      ...override?.interaction,
    },
    chapters: {
      ...base.chapters,
      ...provided?.chapters,
      ...override?.chapters,
    },
  };
}

export function provideScrollRulerOptions(config: ScrollRulerConfig): Provider {
  return {
    provide: SCROLL_RULER_CONFIG,
    useValue: config,
  };
}
