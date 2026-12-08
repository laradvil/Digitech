import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingHero as LandingHeroModel } from '@lib/landing-data-access';
import { CyberGlobe, CyberGlobeConfig } from '@lib/shared-ui';

import { LandingCloudOverlay } from '../landing-cloud-overlay/landing-cloud-overlay';
import { LandingEyeGlyph } from '../landing-eye-glyph/landing-eye-glyph';

/**
 * Monumental editorial hero modeled after `https://getspot.live/#top`:
 * masked wordmark with interactive eye glyph, 3D-perspective tagline reveal,
 * primary dual-line pill CTA, and a projected stage slot below.
 */
@Component({
  selector: 'pos-landing-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LandingEyeGlyph, CyberGlobe, LandingCloudOverlay],
  templateUrl: './landing-hero.html',
  styleUrl: './landing-hero.css',
})
export class LandingHero {
  readonly hero = input.required<LandingHeroModel>();
  readonly navigateAnchor = output<string>();

  protected readonly globeConfig: CyberGlobeConfig = {
    colorscheme: 'dark',
    locations: [
      {
        name: 'Kendari',
        latitude: -3.9985,
        longitude: 122.5129,
        color: 'var(--pos-sys-kaya)',
      },
      {
        name: 'Jakarta',
        latitude: -6.2088,
        longitude: 106.8456,
        color: 'var(--pos-sys-kaya)',
      },
    ],
    routeMode: 'ping-pong',
    routeSpeed: 0.08,
    layerOrder: 0,
    camera: {
      initialDistance: 8.2,
      minimumDistance: 4.8,
      maximumDistance: 11,
    },
    controls: {
      pointer: true,
      pointerMode: 'hover',
      dragModifier: 'shift',
      wheel: true,
      keyboard: false,
    },
    landDotsAssetUrl: '/3d-assets/earth-land-dots.bin',
    showLabels: false,
  };

  protected onAnchorClick(event: Event, href: string): void {
    event.preventDefault();
    this.navigateAnchor.emit(href);
  }
}
