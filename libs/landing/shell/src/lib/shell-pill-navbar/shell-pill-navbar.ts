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
import { NavContent } from '@lp/domain';
import { UiBuddyCursorZone } from '@lp/ui-buddy-cursor';
import { UiEyeGlyph } from '@lp/ui-eye-glyph';
import { Locale } from '@shared/domain';

export interface LocaleOption {
  readonly code: Locale;
  readonly label: string;
}

/**
 * Fixed floating pill navigation bar matching `getspot.live`:
 * interactive eye emblem, vertical slide-swap links, language picker,
 * and high-contrast primary CTA pill.
 */
@Component({
  selector: 'lp-shell-pill-navbar',
  templateUrl: './shell-pill-navbar.html',
  imports: [RouterLink, UiEyeGlyph, UiBuddyCursorZone],
})
export class LpShellPillNavbar {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly localeButton =
    viewChild<ElementRef<HTMLButtonElement>>('localeButton');
  protected readonly localeMenuOpen = signal(false);
  protected readonly localeId = computed(() => this.locale().toUpperCase());
  protected readonly eyeCursor = {
    variant: 'emoji' as const,
    textColor: '#000000',
    color: '#38BDF8',
    label: '👀',
  };

  readonly nav = input.required<NavContent>();
  readonly locale = input.required<Locale>();
  readonly locales = input.required<readonly LocaleOption[]>();
  readonly localeChange = output<Locale>();
  readonly navigateAnchor = output<string>();

  protected toggleLocaleMenu(): void {
    this.localeMenuOpen.update((open) => !open);
  }

  protected closeLocaleMenu(): void {
    this.localeMenuOpen.set(false);
    this.localeButton()?.nativeElement.focus();
  }

  protected selectLocaleAndClose(code: Locale): void {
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

  protected selectLocale(code: Locale): void {
    this.localeChange.emit(code);
  }
}
