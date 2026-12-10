import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { LandingContentStore } from '@lib/landing-domain';
import {
  LandingBuddyCursors,
  LandingFooter,
  LandingGrainOverlay,
  LandingPillNavbar,
  LandingSmoothScrollService,
} from '@lib/landing-ui/shell';
import {
  ScrollRuler,
  ScrollRulerConfig,
  ScrollRulerChapterLabel,
} from '@lib/shared-ui-scrollbar';

@Component({
  selector: 'pos-root',
  imports: [
    RouterModule,
    LandingGrainOverlay,
    LandingBuddyCursors,
    LandingPillNavbar,
    LandingFooter,
    ScrollRuler,
    ScrollRulerChapterLabel,
  ],
  template: `
    <a
      href="#main-content"
      class="type-landing-ui sr-only fixed top-4 left-4 z-60! rounded-full bg-white px-4 py-2 text-black focus:not-sr-only"
    >
      Skip to content
    </a>
    <pos-landing-pill-navbar
      [nav]="store.nav()"
      [locale]="store.locale()"
      [locales]="store.footer().locales"
      (localeChange)="store.setLocale($event)"
      (navigateAnchor)="handleAnchor($event)"
    />
    <pos-landing-grain-overlay />
    <pos-landing-buddy-cursors />
    <main
      id="main-content"
      class="bg-landing-canvas min-h-dvh overflow-x-clip text-white"
    >
      <router-outlet />
    </main>
    <pos-shared-ui-scroll-ruler fixed [config]="rulerConfig">
      <ng-template posRulerChapterLabel let-chapter let-active="active">
        <span
          class="inline-flex items-center gap-1.5 transition-all"
          [class.text-xs]="!active"
          [class.opacity-70]="!active"
          [class.text-sm]="active"
          [class.font-semibold]="active"
          [class.opacity-100]="active"
        >
          <span class="font-mono opacity-75"> 0{{ chapter.index }} </span>
          <span class="text-2xl">{{ chapter.label }}</span>
        </span>
      </ng-template>
    </pos-shared-ui-scroll-ruler>
    <pos-landing-footer
      [footer]="store.footer()"
      [locale]="store.locale()"
      (localeChange)="store.setLocale($event)"
    />
  `,
})
export class App {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly smoothScroll = inject(LandingSmoothScrollService);
  protected readonly store = inject(LandingContentStore);

  constructor() {
    afterNextRender(() => {
      this.smoothScroll.init();
    });
  }

  protected readonly rulerConfig: ScrollRulerConfig = {
    root: {
      side: 'right',
      reveal: 'hover-or-scroll',
      hitWidth: '1rem',
      idleDelayMs: 500,
    },
    scale: {
      divisions: 50,
      majorEvery: 10,
      midEvery: 5,
      labelEvery: 25,
    },
    readout: {
      mode: 'percent',
      suffix: '%',
    },
    chapters: {
      preventDefault: true,
      style: 'notch',
      labels: 'active',
      scrollMargin: 85,
      activationPoint: 0.35,
      snapRadius: 0.035,
      keyboardJump: true,
      nextChapterKey: 'ArrowDown',
      previousChapterKey: 'ArrowUp',
      jumpModifier: 'alt',
      toggleKey: 'j',
      toggleModifier: 'alt',
      ignoreSelectors: ['.no-chapter-jump', 'input', 'textarea', 'select'],
    },
  };

  protected async handleAnchor(href: string): Promise<void> {
    const target = href.startsWith('#') ? href : `#${href}`;
    const currentPath = this.router.url.split('#')[0] || '/';

    if (currentPath !== '/') {
      await this.router.navigateByUrl('/');
      const win = this.doc.defaultView;
      if (win) {
        win.requestAnimationFrame(() => {
          this.smoothScroll.scrollTo(target === '#top' ? 0 : target);
        });
        return;
      }
    }

    this.smoothScroll.scrollTo(target === '#top' ? 0 : target);
  }
}
