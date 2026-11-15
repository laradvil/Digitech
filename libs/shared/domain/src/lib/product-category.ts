import { z } from "zod";

import { ISODateSchema } from "./date";
import { IdSchema } from "./id";
import { PRODUCT_CATEGORY_COLOR_IDS } from "./product-category-color";
import { PRODUCT_CATEGORY_ICON_IDS } from "./product-category-icon";

export const ProductCategorySchema = z.object({
  id: IdSchema,
  name: z.string().trim().min(1),
  color: z.enum(PRODUCT_CATEGORY_COLOR_IDS),
  icon: z.enum(PRODUCT_CATEGORY_ICON_IDS),
  createdAt: ISODateSchema,
  updatedAt: ISODateSchema,
});

export type ProductCategory = z.infer<typeof ProductCategorySchema>;
