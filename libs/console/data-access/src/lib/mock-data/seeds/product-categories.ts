import {
  PRODUCT_CATEGORY_COLOR_PRESETS as colors,
  POS_ICON_PRESETS,
  ProductCategorySchema,
  SchemaInput,
} from '@lib/shared-domain';
import { ObjectUtil, TimeUtil } from '@lib/shared-utils';

import { PRODUCT_CATEGORY_IMAGE_PRESETS as images } from '../constants';

export const productCategories: SchemaInput<typeof ProductCategorySchema>[] = [
  {
    id: 'cat-001',
    name: 'Foods',
    code: 'CAT-001',
    createdAt: TimeUtil.getRelativeIso(4, '08:00:00Z'),
    updatedAt: TimeUtil.getRelativeIso(4, '08:00:00Z'),
    imageUrl: ObjectUtil.randomFrom(images).url,
    color: colors[0].hex,
    icon: ObjectUtil.randomFrom(POS_ICON_PRESETS),
    active: true,
  },
  {
    id: 'cat-002',
    name: 'Coffee',
    code: 'CAT-002',
    createdAt: TimeUtil.getRelativeIso(3, '08:00:00Z'),
    updatedAt: TimeUtil.getRelativeIso(3, '08:00:00Z'),
    imageUrl: ObjectUtil.randomFrom(images).url,
    color: colors[1].hex,
    icon: ObjectUtil.randomFrom(POS_ICON_PRESETS),
  },
  {
    id: 'cat-003',
    name: 'Drinks',
    code: 'CAT-003',
    createdAt: TimeUtil.getRelativeIso(2, '08:00:00Z'),
    updatedAt: TimeUtil.getRelativeIso(2, '08:00:00Z'),
    imageUrl: ObjectUtil.randomFrom(images).url,
    color: colors[2].hex,
    icon: ObjectUtil.randomFrom(POS_ICON_PRESETS),
    active: true,
  },
  {
    id: 'cat-004',
    name: 'Snacks',
    code: 'CAT-004',
    createdAt: TimeUtil.getRelativeIso(1, '08:00:00Z'),
    updatedAt: TimeUtil.getRelativeIso(1, '08:00:00Z'),
    imageUrl: ObjectUtil.randomFrom(images).url,
    color: colors[3].hex,
    icon: ObjectUtil.randomFrom(POS_ICON_PRESETS),
  },
  {
    id: 'cat-005',
    name: 'Extra',
    code: 'CAT-005',
    createdAt: TimeUtil.getRelativeIso(1, '08:00:00Z'),
    updatedAt: TimeUtil.getRelativeIso(1, '08:00:00Z'),
    imageUrl: ObjectUtil.randomFrom(images).url,
    color: colors[4].hex,
    icon: ObjectUtil.randomFrom(POS_ICON_PRESETS),
  },
];
