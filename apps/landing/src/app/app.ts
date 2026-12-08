import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { LandingContentStore } from '@lib/landing-data-access';
import {
  LandingFooter,
  LandingBuddyCursors,
  LandingGrainOverlay,
  LandingPillNavbar,
  LandingSmoothScrollService,
} from '@lib/landing-ui';

@Component({
  imports: [
    RouterModule,
    LandingGrainOverlay,
    LandingBuddyCursors,
    LandingPillNavbar,
    LandingFooter,
  ],
  selector: 'pos-root',
  templateUrl: './app.html',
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
