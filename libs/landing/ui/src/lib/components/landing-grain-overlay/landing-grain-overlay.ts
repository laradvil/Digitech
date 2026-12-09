import { Component } from '@angular/core';

/**
 * Subtle animated film-grain atmosphere layered above the dark landing canvas.
 * Pointer-events are disabled and animation stops under reduced motion.
 */
@Component({
  selector: 'pos-landing-grain-overlay',
  styleUrl: './landing-grain-overlay.css',
  template: `<div class="pos-landing-grain" aria-hidden="true"></div>`,
})
export class LandingGrainOverlay {}
