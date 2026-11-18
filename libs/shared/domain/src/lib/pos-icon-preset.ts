import { z } from "zod";

export const POS_ICON_PRESETS = [
  "add_box",
  "bakery_dining",
  "cake",
  "coffee",
  "cookie",
  "emoji_food_beverage",
  "fastfood",
  "icecream",
  "local_bar",
  "local_cafe",
  "lunch_dining",
  "ramen_dining",
  "restaurant",
  "set_meal",
] as const;

export const PosIconSchema = z.enum(POS_ICON_PRESETS);
export type PosIcon = z.infer<typeof PosIconSchema>;
