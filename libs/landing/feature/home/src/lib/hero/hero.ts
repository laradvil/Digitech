import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Hero } from '@lp/domain';
import { UiCloudOverlay } from '@lp/ui-common';
import { UiEyeGlyph } from '@lp/ui-eye-glyph';
import { CyberGlobe, type CyberGlobeConfig } from '@shared/ui-cyber-globe';

/**
 * Monumental editorial hero modeled after `https://getspot.live/#top`:
 * masked wordmark with interactive eye glyph, 3D-perspective tagline reveal,
 * primary dual-line pill CTA, and a projected stage slot below.
 */
@Component({
  selector: 'lp-hero',
  styleUrl: './hero.css',
  templateUrl: './hero.html',
  imports: [RouterLink, UiEyeGlyph, CyberGlobe, UiCloudOverlay],
})
export class LpHero {
  readonly hero = input.required<Hero>();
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
