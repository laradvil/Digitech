export interface ConsoleDataScope {
  readonly userId: string | null;
  readonly workspaceId: string | null;
}

export type ConsoleDataScopeTransition = 'unchanged' | 'clear' | 'refresh';

export function consoleDataScopeTransition(
  previous: ConsoleDataScope | null,
  next: ConsoleDataScope,
): ConsoleDataScopeTransition {
  if (previous === null) {
    return next.userId === null || next.workspaceId === null
      ? 'clear'
      : 'refresh';
  }
  if (
    previous.userId === next.userId &&
    previous.workspaceId === next.workspaceId
  ) {
    return 'unchanged';
  }
  return next.userId === null || next.workspaceId === null
    ? 'clear'
    : 'refresh';
}
