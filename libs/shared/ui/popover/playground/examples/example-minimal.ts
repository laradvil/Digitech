import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButton } from '@angular/material/button';
// These imports intentionally cross packaged entry points within this library.
import { PosPopoverDirective } from '@pos/popover';

@Component({
  selector: 'pos-example-minimal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, PosPopoverDirective],
  template: `
    <div class="flex flex-wrap items-center gap-3">
      <button
        type="button"
        matButton="filled"
        posPopover="Hi, I'm a standalone popover!"
        posPopoverPlacement="bottom"
      >
        Open Popover
      </button>
    </div>
  `,
})
export class PosExampleMinimalComponent {}
