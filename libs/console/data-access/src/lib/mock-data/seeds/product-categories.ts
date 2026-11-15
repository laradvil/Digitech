import { ProductCategorySchema, SchemaInput } from "@lib/shared-domain";
import { TimeUtil } from "@lib/shared-utils";

export const productCategories: SchemaInput<typeof ProductCategorySchema>[] = [
  {
    id: "category-001",
    name: "Makanan",
    color: "cyan",
    icon: "restaurant",
    createdAt: TimeUtil.getRelativeIso(4, "08:00:00Z"),
    updatedAt: TimeUtil.getRelativeIso(4, "08:00:00Z"),
  },
  {
    id: "category-002",
    name: "Kopi",
    color: "mocha",
    icon: "coffee",
    createdAt: TimeUtil.getRelativeIso(3, "08:00:00Z"),
    updatedAt: TimeUtil.getRelativeIso(3, "08:00:00Z"),
  },
  {
    id: "category-003",
    name: "Minuman",
    color: "emerald",
    icon: "local_cafe",
    createdAt: TimeUtil.getRelativeIso(2, "08:00:00Z"),
    updatedAt: TimeUtil.getRelativeIso(2, "08:00:00Z"),
  },
  {
    id: "category-004",
    name: "Extra",
    color: "rose",
    icon: "add_box",
    createdAt: TimeUtil.getRelativeIso(1, "08:00:00Z"),
    updatedAt: TimeUtil.getRelativeIso(1, "08:00:00Z"),
  },
];
