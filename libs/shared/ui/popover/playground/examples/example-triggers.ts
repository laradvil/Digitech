import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButton } from '@angular/material/button';
// These imports intentionally cross packaged entry points within this library.
import { PosPopoverDirective } from '@pos/popover';

@Component({
  selector: 'pos-example-triggers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, PosPopoverDirective],
  template: `
    <div class="flex flex-wrap gap-3">
      <button
        type="button"
        matButton="tonal"
        posPopover="Click Mode — click outside or press Escape to dismiss."
        posPopoverTrigger="click"
        posPopoverPlacement="bottom"
      >
        Click Mode
      </button>

      <button
        type="button"
        matButton="tonal"
        posPopover="Hint Mode — opens on hover or keyboard focus."
        posPopoverTrigger="hint"
        posPopoverPlacement="bottom"
      >
        Hint Mode
      </button>

      <button
        type="button"
        matButton="tonal"
        posPopover="Hover Mode — move your pointer safely into this panel."
        posPopoverTrigger="hover"
        posPopoverPlacement="bottom"
      >
        Hover Mode
      </button>
    </div>
  `,
})
export class PosExampleTriggersComponent {}
