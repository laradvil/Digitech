import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { LandingContentStore } from '@lib/landing-domain';
import {
  LandingBuddyCursors,
  LandingFooter,
  LandingGrainOverlay,
  LandingPillNavbar,
  LandingSmoothScrollService,
} from '@lib/landing-ui/shell';
import { ScrollRuler } from '@lib/shared-ui-scroll-ruler';

@Component({
  selector: 'pos-root',
  imports: [
    RouterModule,
    LandingGrainOverlay,
    LandingBuddyCursors,
    LandingPillNavbar,
    LandingFooter,
    ScrollRuler,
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
    <pos-shared-ui-scroll-ruler
      controlsId="main-content"
      padding="1.5rem"
      width="3.5rem"
      [fixed]="true"
      [label]="
        store.locale() === 'id'
          ? 'Posisi gulir halaman'
          : 'Page scroll position'
      "
    />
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
