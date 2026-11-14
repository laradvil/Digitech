import { Component, input } from '@angular/core';

export interface CyberGridBgConfig {
  readonly colorscheme?: 'dark' | 'light';
  readonly lineColor: string;
  readonly glowColor: string;
  readonly opacity: number;
  readonly cellSize: number;
  readonly perspective: number;
  readonly layerOrder: number;
}

@Component({
  selector: 'pos-shared-ui-cyber-grid-bg',
  styleUrl: './cyber-grid-bg.css',
  host: {
    '[attr.data-colorscheme]': 'config().colorscheme ?? "dark"',
    '[style.z-index]': 'config().layerOrder',
    '[style.--grid-line-color]': 'config().lineColor',
    '[style.--grid-glow-color]': 'config().glowColor',
    '[style.--grid-opacity]': 'config().opacity',
    '[style.--grid-size]': 'config().cellSize + "px"',
    '[style.--grid-perspective]': 'config().perspective + "px"',
  },
  template: `
    <div class="cyber-grid-bg" aria-hidden="true">
      <div class="grid-plane"></div>
      <div class="grid-horizon"></div>
      <div class="grid-glow"></div>
    </div>
  `,
})
export class CyberGridBg {
  readonly config = input.required<CyberGridBgConfig>();
}
