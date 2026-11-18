import { Component, input, model, output, ViewEncapsulation } from "@angular/core";
import { MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";
import { ColorPreset } from "@lib/shared-domain";

@Component({
  selector: "pos-console-ui-color-input",
  templateUrl: "./color-input.html",
  styleUrl: "./color-input.css",
  encapsulation: ViewEncapsulation.None,
  imports: [MatIconButton, MatIcon, MatTooltip],
})
export class ColorInput {
  readonly title = input("Accent Color");
  readonly colorOptions = input.required<ColorPreset[]>();
  readonly selectedColor = model<string>("");
  readonly valueDistinct = output<string>();
  readonly add = output<string>();

  addColor() {
    console.log("TODO: open dialog...");
  }

  constructor() {
    this.selectedColor.subscribe((v) => {
      this.valueDistinct.emit(v);
    });
  }
}
