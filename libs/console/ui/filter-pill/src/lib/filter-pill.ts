import { Component, input, model, ViewEncapsulation } from '@angular/core';
import { MatOptionModule, MatRipple } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

export type FilterPillOption = { label: string; value: string };
export type FilterPillOptions = readonly { label: string; value: string }[];

type DisplayStyle = 'capsule' | 'dropdown';

@Component({
  selector: 'pos-console-ui-filter-pill',
  templateUrl: './filter-pill.html',
  styleUrl: './filter-pill.css',
  encapsulation: ViewEncapsulation.None,
  imports: [MatRipple, MatFormFieldModule, MatSelectModule, MatOptionModule],
})
export class FilterPill {
  readonly active = model<string>('all');
  readonly options = input.required<FilterPillOptions>();
  readonly displayStyle = input<DisplayStyle>('capsule');
  readonly inputLabel = input('Select one');
}
