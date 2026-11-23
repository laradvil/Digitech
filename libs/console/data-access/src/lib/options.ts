import { VisibilityFilter } from '@lib/shared-domain';

export type ProductFilters = {
  readonly search: string;
  readonly categoryIds: readonly string[];
  readonly visibility: VisibilityFilter;
};
