import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { ContentStore } from '@landing/data-access';
import {
  ScrollRuler,
  ScrollRulerConfig,
  ScrollRulerChapterLabel,
} from '@shared/ui-scrollbar';

import { ShellBuddyCursors } from './shell-buddy-cursors/shell-buddy-cursors';
import { ShellFooter } from './shell-footer/shell-footer';
import { ShellGrainOverlay } from './shell-grain-overlay/shell-grain-overlay';
import { ShellPillNavbar } from './shell-pill-navbar/shell-pill-navbar';
import { ShellSmoothScrollService } from './shell-smooth-scroll';

@Component({
  selector: 'pos-landing-shell',
  templateUrl: './shell.html',
  imports: [
    RouterModule,
    ShellGrainOverlay,
    ShellBuddyCursors,
    ShellPillNavbar,
    ShellFooter,
    ScrollRuler,
    ScrollRulerChapterLabel,
  ],
})
export class LandingShell {
  readonly #doc = inject(DOCUMENT);
  readonly #router = inject(Router);
  readonly #smoothScroll = inject(ShellSmoothScrollService);

  protected readonly store = inject(ContentStore);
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
    const currentPath = this.#router.url.split('#')[0] || '/';
    if (currentPath !== '/') {
      await this.#router.navigateByUrl('/');
      const win = this.#doc.defaultView;
      if (win) {
        win.requestAnimationFrame(() => {
          this.#smoothScroll.scrollTo(target === '#top' ? 0 : target);
        });
        return;
      }
    }
    this.#smoothScroll.scrollTo(target === '#top' ? 0 : target);
  }

  constructor() {
    afterNextRender(() => {
      this.#smoothScroll.init();
    });
  }
}
