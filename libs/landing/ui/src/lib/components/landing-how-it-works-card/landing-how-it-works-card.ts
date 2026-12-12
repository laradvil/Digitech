import { Component, input } from '@angular/core';
import { LandingHowItWorksStep } from '@lib/landing-domain';
import { PosInteractiveCardDirective } from '@lib/shared-ui-common';

import { LandingHowItWorksScene } from '../landing-how-it-works-scene/landing-how-it-works-scene';

/**
 * Aspect-locked `3:4` dark card for the `#how-it-works` 3-step showcase.
 * Reuses `PosInteractiveCardDirective` for hover lift while keeping the minimal `#000` frame.
 */
@Component({
  selector: 'pos-landing-how-it-works-card',
  templateUrl: './landing-how-it-works-card.html',
  host: {
    class: 'block w-[min(68vw,420px)] lg:w-full',
  },
  imports: [PosInteractiveCardDirective, LandingHowItWorksScene],
})
export class LandingHowItWorksCard {
  readonly step = input.required<LandingHowItWorksStep>();
}
