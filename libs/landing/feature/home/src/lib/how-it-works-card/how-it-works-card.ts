import { Component, input } from '@angular/core';
import { HowItWorksStep } from '@lp/domain';
import { PosInteractiveCardDirective } from '@shared/ui-common';

import { LpHowItWorksScene } from './how-it-works-scene/how-it-works-scene';

/**
 * Aspect-locked `3:4` dark card for the `#how-it-works` 3-step showcase.
 * Reuses `PosInteractiveCardDirective` for hover lift while keeping the minimal `#000` frame.
 */
@Component({
  selector: 'lp-how-it-works-card',
  templateUrl: './how-it-works-card.html',
  host: {
    class: 'block w-[min(68vw,420px)] lg:w-full',
  },
  imports: [PosInteractiveCardDirective, LpHowItWorksScene],
})
export class LpHowItWorksCard {
  readonly step = input.required<HowItWorksStep>();
}
