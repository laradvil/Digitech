import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButton } from '@angular/material/button';
// These imports intentionally cross packaged entry points within this library.
import { PosPopoverDirective } from '@pos/popover';

@Component({
  selector: 'pos-example-placements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, PosPopoverDirective],
  template: `
    <div class="flex flex-wrap gap-3">
      <button
        type="button"
        matButton="outlined"
        posPopover="Bottom Popover!"
        posPopoverPlacement="bottom"
      >
        Bottom
      </button>
      <button
        type="button"
        matButton="outlined"
        posPopover="Right Popover!"
        posPopoverPlacement="right"
      >
        Right
      </button>
      <button
        type="button"
        matButton="outlined"
        posPopover="Left Popover!"
        posPopoverPlacement="left"
      >
        Left
      </button>
      <button
        type="button"
        matButton="outlined"
        posPopover="Top Popover!"
        posPopoverPlacement="top"
      >
        Top
      </button>
    </div>
  `,
})
export class PosExamplePlacementsComponent {}
