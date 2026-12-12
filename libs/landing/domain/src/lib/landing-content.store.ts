import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Service, signal } from '@angular/core';

import {
  LandingContent,
  LandingLocale,
  LandingLocaleSchema,
  parseLandingContent,
} from './landing-content.schema';
import { LANDING_CONTENT_BY_LOCALE } from './landing-content.seed';

/**
 * Reactive, Zod-validated content store for `@app/landing`.
 */
@Service()
export class LandingContentStore {
  private readonly doc = inject(DOCUMENT);

  readonly supportedLocales: readonly LandingLocale[] = ['en', 'id'];
  readonly locale = signal<LandingLocale>('en');

  readonly content = computed<LandingContent>(() =>
    parseLandingContent(LANDING_CONTENT_BY_LOCALE[this.locale()]),
  );

  readonly nav = computed(() => this.content().nav);
  readonly hero = computed(() => this.content().hero);
  readonly statement = computed(() => this.content().statement);
  readonly howItWorks = computed(() => this.content().howItWorks);
  readonly highlights = computed(() => this.content().highlights);
  readonly useCases = computed(() => this.content().useCases);
  readonly journal = computed(() => this.content().journal);
  readonly faq = computed(() => this.content().faq);
  readonly finalCta = computed(() => this.content().finalCta);
  readonly footer = computed(() => this.content().footer);

  constructor() {
    effect(() => {
      const locale = this.locale();
      this.doc.documentElement.lang = locale;
      try {
        this.doc.defaultView?.localStorage.setItem(
          'posisu.landing.locale',
          locale,
        );
      } catch {
        // Storage can be unavailable in private browsing; the live preference still works.
      }
    });
    try {
      const saved = this.doc.defaultView?.localStorage.getItem(
        'posisu.landing.locale',
      );
      const parsed = LandingLocaleSchema.safeParse(saved);
      if (parsed.success) this.locale.set(parsed.data);
    } catch {
      // Keep English as the default when browser storage is unavailable.
    }
  }

  setLocale(next: unknown): void {
    const parsed = LandingLocaleSchema.safeParse(next);
    if (parsed.success) {
      this.locale.set(parsed.data);
    }
  }
}
