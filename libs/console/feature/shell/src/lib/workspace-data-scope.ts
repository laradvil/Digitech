export interface WorkspaceDataScope {
  readonly userId: string | null;
  readonly workspaceId: string | null;
}

export type WorkspaceDataScopeTransition = 'unchanged' | 'clear' | 'refresh';

export function workspaceDataScopeTransition(
  previous: WorkspaceDataScope | null,
  next: WorkspaceDataScope,
): WorkspaceDataScopeTransition {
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
