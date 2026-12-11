import type { Paginated } from '@lib/console-domain';
import { ObjectUtil } from '@lib/shared-utils';

export function paginate<T>(
  sortedItems: readonly T[],
  pageIndex: number,
  pageSize: number,
): Paginated<T> {
  const total = sortedItems.length;
  const safePageSize = Math.max(1, pageSize);
  const start = pageIndex * safePageSize;
  return {
    items: ObjectUtil.copy(sortedItems.slice(start, start + safePageSize)),
    pageIndex,
    pageSize: safePageSize,
    total,
  };
}
