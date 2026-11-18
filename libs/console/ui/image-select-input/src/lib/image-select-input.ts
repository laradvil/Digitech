import { Component, model, ViewEncapsulation } from "@angular/core";
import { form, FormField } from "@angular/forms/signals";
import { MatButton } from "@angular/material/button";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { MatTooltip } from "@angular/material/tooltip";
import { ImagePreset } from "@lib/shared-domain";

@Component({
  selector: "pos-console-ui-image-select-input",
  templateUrl: "./image-select-input.html",
  styleUrl: "./image-select-input.css",
  encapsulation: ViewEncapsulation.None,
  imports: [FormField, MatButton, MatIcon, MatTooltip, MatFormFieldModule, MatInputModule],
})
export class ImageSelectInput {
  readonly options = model.required<ImagePreset[]>();
  readonly selectedUrl = model<string>("");
  readonly urlFormFiend = form(this.selectedUrl);

  x = 1;

  // TODO: do not do this here, this only have to reset the url to empty
  // all logic should be from outside components.
  removeSelected(url: string): void {
    this.options.update((items) => {
      return items.filter((x) => x.url?.trim() !== url.trim());
    });
    this.selectedUrl.set("");
  }

  addImage(): void {
    const newImage: ImagePreset = {
      label: `${Date.now()}`,
      url: `https://picsum.photos/320?random=${++this.x}`,
    };
    this.options.update((x) => [...x, newImage]);
    this.selectedUrl.set(newImage.url || "");
  }
}
