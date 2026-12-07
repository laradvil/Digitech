import { booleanAttribute, Component, input, model } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIcon } from '@angular/material/icon';

export type TabOption<T extends string = string> = {
  label: string;
  icon: string;
  value: T;
};

type Size = 'small' | 'medium' | 'large';

export type TabOptions<T extends string = string> = readonly TabOption<T>[];

@Component({
  selector: 'pos-console-ui-simple-tabs',
  styleUrl: './simple-tabs.css',
  templateUrl: './simple-tabs.html',
  imports: [MatIcon, MatButtonToggleModule],
})
export class SimpleTabs<T extends string = string> {
  readonly active = model.required<T>();
  readonly options = input.required<TabOptions<T>>();
  readonly size = input<Size>('medium');
  readonly ariaLabel = input('Tabs');
  readonly iconOnly = input(false, { transform: booleanAttribute });
}
