import type { Router } from '@angular/router';

const WORKSPACE_MATCH_OPTIONS = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
} as const;

export async function navigateToWorkspace(
  router: Pick<Router, 'isActive' | 'navigateByUrl'>,
  route: string,
): Promise<void> {
  if (router.isActive(route, WORKSPACE_MATCH_OPTIONS)) return;

  if (!(await router.navigateByUrl(route))) {
    throw new Error('Navigation to the user workspace was cancelled.');
  }
}
