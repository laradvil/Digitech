import type { Workspace, WorkspaceId } from '@lib/console-domain';

export interface CreateWorkspaceSetupInput {
  readonly name: string;
  readonly slug: string;
  readonly owner: {
    readonly handle: string;
    readonly displayName: string;
    readonly email: string;
  };
}

export interface WorkspaceSetupResult {
  readonly workspace: Workspace;
  readonly ownerHandle: string;
  readonly activationCode: string;
}

export abstract class WorkspaceRepo {
  abstract list(): Promise<Workspace[]>;
  abstract createSetup(
    input: CreateWorkspaceSetupInput,
  ): Promise<WorkspaceSetupResult>;
  abstract update(
    id: WorkspaceId,
    input: Pick<Workspace, 'name' | 'slug'>,
  ): Promise<Workspace>;
  abstract reissueOwnerActivation(
    workspaceId: WorkspaceId,
  ): Promise<{ ownerHandle: string; activationCode: string }>;
}
