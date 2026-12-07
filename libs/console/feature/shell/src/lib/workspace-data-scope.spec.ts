import { describe, expect, it } from 'vitest';

import { workspaceDataScopeTransition } from './workspace-data-scope';

describe('workspaceDataScopeTransition', () => {
  it('refreshes the initial signed-in scope when a shell is recreated', () => {
    expect(
      workspaceDataScopeTransition(null, {
        userId: 'u-owner-harbor',
        workspaceId: 'ws-harbor',
      }),
    ).toBe('refresh');
  });

  it('clears cached workspace data on sign-out', () => {
    expect(
      workspaceDataScopeTransition(
        { userId: 'u-owner-1', workspaceId: 'ws-default' },
        { userId: null, workspaceId: null },
      ),
    ).toBe('clear');
  });

  it('refreshes data when a different workspace user signs in after sign-out', () => {
    expect(
      workspaceDataScopeTransition(
        { userId: null, workspaceId: null },
        { userId: 'u-owner-harbor', workspaceId: 'ws-harbor' },
      ),
    ).toBe('refresh');
  });

  it('refreshes when the user or selected workspace changes', () => {
    expect(
      workspaceDataScopeTransition(
        { userId: 'u-owner-1', workspaceId: 'ws-default' },
        { userId: 'u-owner-harbor', workspaceId: 'ws-harbor' },
      ),
    ).toBe('refresh');
    expect(
      workspaceDataScopeTransition(
        { userId: 'u-admin', workspaceId: 'ws-default' },
        { userId: 'u-admin', workspaceId: 'ws-harbor' },
      ),
    ).toBe('refresh');
  });

  it('leaves data alone when the authenticated scope is unchanged', () => {
    expect(
      workspaceDataScopeTransition(
        { userId: 'u-owner-1', workspaceId: 'ws-default' },
        { userId: 'u-owner-1', workspaceId: 'ws-default' },
      ),
    ).toBe('unchanged');
  });
});
