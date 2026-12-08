import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
// These imports intentionally cross packaged entry points within this library.
import { PosPopoverDirective } from '@pos/popover';

@Component({
  selector: 'pos-example-manual-trigger',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, MatFormField, MatInput, MatLabel, PosPopoverDirective],
  template: `
    <div class="flex flex-col items-start gap-3">
      <mat-form-field
        appearance="outline"
        class="w-full max-w-xs"
        posPopover="Username is already taken"
        posPopoverTrigger="noop"
        posPopoverPlacement="bottom"
        posPopoverAccent="#f43f5e"
      >
        <mat-label>Username</mat-label>
        <input matInput type="text" placeholder="Enter your username" />
      </mat-form-field>

      <div class="flex flex-wrap gap-2">
        <button type="button" matButton="filled" (click)="open()">
          Open Popover
        </button>
        <button type="button" matButton="outlined" (click)="close()">
          Close Popover
        </button>
        <button type="button" matButton="text" (click)="toggle()">
          Toggle Popover
        </button>
      </div>
    </div>
  `,
})
export class PosExampleManualTriggerComponent {
  private readonly popover = viewChild.required(PosPopoverDirective);

  open(): void {
    this.popover().open();
  }

  close(): void {
    this.popover().close();
  }

  toggle(): void {
    this.popover().toggle();
  }
}
