import { z } from 'zod';

import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

export const POS_ICON_PRESETS = [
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

export const BaseIconSchema = z.enum(POS_ICON_PRESETS).and(z.string());
export const PosIconSchema = z.union([
  BaseIconSchema,
  z.string().transform((val) => val as string & {}),
]);
export type PosIcon = z.infer<typeof PosIconSchema>;

export const WorkspacePosIconSchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema,
  icon: PosIconSchema,
});
export type WorkspacePosIcon = z.infer<typeof WorkspacePosIconSchema>;
