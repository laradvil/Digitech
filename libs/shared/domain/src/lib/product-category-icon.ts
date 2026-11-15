export const PRODUCT_CATEGORY_ICON_IDS = [
  'add_box',
  'bakery_dining',
  'cake',
  'coffee',
  'cookie',
  'emoji_food_beverage',
  'fastfood',
  'icecream',
  'local_bar',
  'local_cafe',
  'lunch_dining',
  'ramen_dining',
  'restaurant',
  'set_meal',
] as const;

export type ProductCategoryIcon = (typeof PRODUCT_CATEGORY_ICON_IDS)[number];
