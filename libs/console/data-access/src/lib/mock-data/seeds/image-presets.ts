import { ImagePresetSchema, SchemaInput } from '@lib/shared-domain';
import { TimeUtil } from '@lib/shared-utils';

function makeUrl(name: string): string {
  return `https://images.unsplash.com/${name}?auto=format&fit=crop&w=360&q=80`;
}

export const imagePresets: SchemaInput<typeof ImagePresetSchema>[] = [
  {
    id: 'img-001',
    label: 'None',
    url: '',
    createdAt: TimeUtil.getRelativeIso(4, '08:00:00Z'),
  },
  {
    id: 'img-002',
    label: 'Coffee',
    url: makeUrl('vector-1768952624832-c2059ca74a5f'),
    imagePath: makeUrl('vector-1768952624832-c2059ca74a5f'),
    createdAt: TimeUtil.getRelativeIso(5, '08:00:00Z'),
  },
  {
    id: 'img-003',
    label: 'Foods',
    url: makeUrl('vector-1740294799662-8407742d8edc'),
    imagePath: makeUrl('vector-1740294799662-8407742d8edc'),
    createdAt: TimeUtil.getRelativeIso(6, '08:00:00Z'),
  },
  {
    id: 'img-004',
    label: 'Ramen',
    url: makeUrl('vector-1775447260935-38eff2f83f4a'),
    imagePath: makeUrl('vector-1775447260935-38eff2f83f4a'),
    createdAt: TimeUtil.getRelativeIso(7, '08:00:00Z'),
  },
  {
    id: 'img-005',
    label: 'Tea',
    url: makeUrl('vector-1768868054928-2dcb36045018'),
    imagePath: makeUrl('vector-1768868054928-2dcb36045018'),
    createdAt: TimeUtil.getRelativeIso(8, '08:00:00Z'),
  },
  {
    id: 'img-006',
    label: 'Cakes',
    url: makeUrl('vector-1761471761803-691dc2b597bb'),
    imagePath: makeUrl('vector-1761471761803-691dc2b597bb'),
    createdAt: TimeUtil.getRelativeIso(7, '08:00:00Z'),
  },
];
