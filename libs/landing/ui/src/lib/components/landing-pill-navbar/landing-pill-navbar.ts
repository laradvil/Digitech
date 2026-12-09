import {
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingLocale, LandingNav } from '@lib/landing-domain';
import { PosPopoverDirective } from '@pos/popover';

import { LandingEyeGlyph } from '../landing-eye-glyph/landing-eye-glyph';
import { LandingCursorZoneDirective } from '../../directives/landing-cursor-zone.directive';

export interface LandingLocaleOption {
  readonly code: LandingLocale;
  readonly label: string;
}

/**
 * Fixed floating pill navigation bar matching `getspot.live`:
 * interactive eye emblem, vertical slide-swap links, popover language picker,
 * and high-contrast primary CTA pill.
 */
@Component({
  selector: 'pos-landing-pill-navbar',
  templateUrl: './landing-pill-navbar.html',
  imports: [RouterLink, PosPopoverDirective, LandingEyeGlyph, LandingCursorZoneDirective],
})
export class LandingPillNavbar {
  protected readonly eyeCursor = {
    variant: 'emoji' as const,
    textColor: '#000000',
    color: '#38BDF8',
    label: '👀',
  };
  readonly nav = input.required<LandingNav>();
  readonly locale = input.required<LandingLocale>();
  readonly locales = input.required<readonly LandingLocaleOption[]>();
  readonly localeChange = output<LandingLocale>();
  readonly navigateAnchor = output<string>();
  protected readonly shortLocale = computed(() => this.locale().toUpperCase());
  protected onAnchorClick(event: Event, href: string): void {
    event.preventDefault();
    this.navigateAnchor.emit(href);
  }
  protected selectLocale(code: LandingLocale): void {
    this.localeChange.emit(code);
  }
}
