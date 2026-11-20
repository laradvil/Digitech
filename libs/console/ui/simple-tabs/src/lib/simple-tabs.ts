import {
  booleanAttribute,
  Component,
  input,
  model,
  ViewEncapsulation,
} from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIcon } from '@angular/material/icon';

export type TabOption = {
  label: string;
  icon: string;
  value: string;
};

type ViewMode = "table" | "cards";
type Size = 'small' | 'medium' | 'large';

export type TabOptions = readonly TabOption[];

@Component({
  selector: 'pos-console-ui-simple-tabs',
  styleUrl: './simple-tabs.css',
  templateUrl: './simple-tabs.html',
  encapsulation: ViewEncapsulation.None,
  imports: [MatIcon, MatButtonToggleModule],
})
export class SimpleTabs {
  readonly active = model<ViewMode>('cards');
  readonly options = input.required<TabOptions>();
  readonly size = input<Size>('medium');
  readonly ariaLabel = input('Tabs');
  readonly iconOnly = input(false, { transform: booleanAttribute });
}
