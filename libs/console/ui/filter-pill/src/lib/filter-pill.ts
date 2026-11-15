import { Component, input, model, ViewEncapsulation } from "@angular/core";
import { MatRipple } from "@angular/material/core";

export type FilterPillOption = { label: string; value: string };
export type FilterPillOptions = readonly { label: string; value: string }[];

@Component({
  selector: "pos-console-ui-filter-pill",
  templateUrl: "./filter-pill.html",
  styleUrl: "./filter-pill.css",
  encapsulation: ViewEncapsulation.None,
  imports: [MatRipple],
})
export class FilterPill {
  readonly active = model<string>("all");
  readonly options = input.required<FilterPillOptions>();
}
