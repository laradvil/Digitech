import {
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingLocale, LandingNav } from '@lib/landing-domain';

import { LandingCursorZoneDirective } from '../../directives/landing-cursor-zone.directive';
import { LandingEyeGlyph } from '../landing-eye-glyph/landing-eye-glyph';

export interface LandingLocaleOption {
  readonly code: LandingLocale;
  readonly label: string;
}

/**
 * Fixed floating pill navigation bar matching `getspot.live`:
 * interactive eye emblem, vertical slide-swap links, language picker,
 * and high-contrast primary CTA pill.
 */
@Component({
  selector: 'pos-landing-pill-navbar',
  templateUrl: './landing-pill-navbar.html',
  imports: [RouterLink, LandingEyeGlyph, LandingCursorZoneDirective],
})
export class LandingPillNavbar {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly localeButton =
    viewChild<ElementRef<HTMLButtonElement>>('localeButton');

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
  protected readonly localeMenuOpen = signal(false);
  protected readonly shortLocale = computed(() => this.locale().toUpperCase());

  protected toggleLocaleMenu(): void {
    this.localeMenuOpen.update((open) => !open);
  }

  protected closeLocaleMenu(): void {
    this.localeMenuOpen.set(false);
    this.localeButton()?.nativeElement.focus();
  }

  protected selectLocaleAndClose(code: LandingLocale): void {
    this.selectLocale(code);
    this.closeLocaleMenu();
  }

  @HostListener('document:click', ['$event'])
  protected closeMenuOnOutsideClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node | null)) {
      this.localeMenuOpen.set(false);
    }
  }

  protected onAnchorClick(event: Event, href: string): void {
    event.preventDefault();
    this.navigateAnchor.emit(href);
  }
  protected selectLocale(code: LandingLocale): void {
    this.localeChange.emit(code);
  }
}
