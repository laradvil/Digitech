import { type Router, isActive } from '@angular/router';

const CONSOLE_MATCH_OPTIONS = {
  paths: 'exact',
  fragment: 'ignored',
  queryParams: 'ignored',
  matrixParams: 'ignored',
} as const;

export async function enterConsole(
  router: Router,
  route: string,
): Promise<void> {
  const routeActive = isActive(route, router, CONSOLE_MATCH_OPTIONS);
  if (routeActive()) return;
  if (!(await router.navigateByUrl(route))) {
    throw new Error('Navigation to the user workspace was cancelled.');
  }
}
