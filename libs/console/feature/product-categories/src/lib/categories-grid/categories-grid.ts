import { Component, input, model, ViewEncapsulation } from "@angular/core";
import { MatCard } from "@angular/material/card";
import { MatIcon } from "@angular/material/icon";

// TODO: use real interface!
export interface ProductCategory {
  id: string;
  code: string;
  name: string;
  icon: string;
  color: string;
  image: string;
  itemCount: number;
  routing: string;
  active: boolean;
}

export type AsideMode = "edit" | "create";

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

  // TODO: save as util
  hexToRgba(hex: string, alpha: number): string {
    let clean = hex.replace("#", "");
    if (clean.length === 3) {
      clean = clean
        .split("")
        .map((c) => c + c)
        .join("");
    }
    const num = parseInt(clean, 16);
    if (isNaN(num)) return `rgba(0, 240, 255, ${alpha})`;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
