import { ImagePresetSchema, SchemaInput } from '@lib/console-domain';
import { TimeUtil } from '@lib/shared-utils';

function makeUrl(name: string): string {
  return `https://images.unsplash.com/${name}?auto=format&fit=crop&w=360&q=80`;
}

export const imagePresets: SchemaInput<typeof ImagePresetSchema>[] = [
  {
    id: 'img-001',
    workspaceId: 'ws-default',
    label: 'None',
    url: '',
    createdAt: TimeUtil.getRelativeIso(4, '08:00:00Z'),
  },
  {
    id: 'img-002',
    workspaceId: 'ws-default',
    label: 'Coffee',
    url: makeUrl('vector-1768952624832-c2059ca74a5f'),
    imagePath: makeUrl('vector-1768952624832-c2059ca74a5f'),
    createdAt: TimeUtil.getRelativeIso(5, '08:00:00Z'),
  },
  {
    id: 'img-003',
    workspaceId: 'ws-default',
    label: 'Foods',
    url: makeUrl('vector-1740294799662-8407742d8edc'),
    imagePath: makeUrl('vector-1740294799662-8407742d8edc'),
    createdAt: TimeUtil.getRelativeIso(6, '08:00:00Z'),
  },
  {
    id: 'img-004',
    workspaceId: 'ws-default',
    label: 'Ramen',
    url: makeUrl('vector-1775447260935-38eff2f83f4a'),
    imagePath: makeUrl('vector-1775447260935-38eff2f83f4a'),
    createdAt: TimeUtil.getRelativeIso(7, '08:00:00Z'),
  },
  {
    id: 'img-005',
    workspaceId: 'ws-default',
    label: 'Tea',
    url: makeUrl('vector-1768868054928-2dcb36045018'),
    imagePath: makeUrl('vector-1768868054928-2dcb36045018'),
    createdAt: TimeUtil.getRelativeIso(8, '08:00:00Z'),
  },
  {
    id: 'img-006',
    workspaceId: 'ws-default',
    label: 'Cakes',
    url: makeUrl('vector-1761471761803-691dc2b597bb'),
    imagePath: makeUrl('vector-1761471761803-691dc2b597bb'),
    createdAt: TimeUtil.getRelativeIso(7, '08:00:00Z'),
  },
];
