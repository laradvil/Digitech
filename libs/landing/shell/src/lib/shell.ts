import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { LpContentStore } from '@lp/data-access';
import { UiBuddyCursor } from '@lp/ui-buddy-cursor';
import { UiSmoothScroll } from '@lp/ui-scroll';
import {
  ScrollRuler,
  ScrollRulerConfig,
  ScrollRulerChapterLabel,
} from '@shared/ui-scrollbar';

import { LpShellFooter } from './shell-footer/shell-footer';
import { LpShellGrainOverlay } from './shell-grain-overlay/shell-grain-overlay';
import { LpShellPillNavbar } from './shell-pill-navbar/shell-pill-navbar';

@Component({
  selector: 'lp-shell',
  templateUrl: './shell.html',
  imports: [
    RouterModule,
    UiBuddyCursor,
    ScrollRuler,
    ScrollRulerChapterLabel,
    LpShellPillNavbar,
    LpShellGrainOverlay,
    LpShellFooter,
  ],
})
export class LpShell {
  readonly #doc = inject(DOCUMENT);
  readonly #router = inject(Router);
  readonly #smoothScroll = inject(UiSmoothScroll);

  protected readonly store = inject(LpContentStore);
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
