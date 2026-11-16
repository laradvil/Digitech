import { Component, input, model, ViewEncapsulation } from "@angular/core";
import { MatCard } from "@angular/material/card";
import { MatIcon } from "@angular/material/icon";
import { hexToRgba, type AsideMode, type ProductCategory } from "../helper.type";

@Component({
  selector: "pos-console-product-categories-grid",
  styleUrl: "./categories-grid.css",
  templateUrl: "./categories-grid.html",
  encapsulation: ViewEncapsulation.None,
  imports: [MatCard, MatIcon],
})
export class CategoriesGrid {
  readonly categories = input.required<ProductCategory[]>();
  readonly selectedId = model<string>();
  readonly mode = model<AsideMode>();

  hexToRgba(hex: string, alpha: number) {
    return hexToRgba(hex, alpha);
  }
}
