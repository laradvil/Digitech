export type AsideMode = "edit" | "create";
export type ViewMode = "cards" | "table";
export type FilterType = "all" | "active" | "with-image" | "no-image";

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

// TODO: save as util
export function hexToRgba(hex: string, alpha: number): string {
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
