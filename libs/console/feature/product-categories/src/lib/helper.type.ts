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

