import { Injectable } from '@angular/core';
import {
  AccessAuditRepo,
  parseOrThrowRepoError,
  RepoRequestOptions,
  RepoError,
} from '@lib/console-data-access';
import {
  AccessAuditEvent,
  AccessAuditQuery,
  AccessAuditQuerySchema,
  RecordAccessAuditInput,
} from '@lib/console-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { MockBaseRepo } from '../repos/mock-base.repo';

@Injectable()
export class MockAccessAuditRepo
  extends MockBaseRepo
  implements AccessAuditRepo
{
  record(input: RecordAccessAuditInput): Promise<AccessAuditEvent> {
    return this.respondInPromise(() => {
      const actor = this.db.storeContext.requireUser(this.actor);
      if (input.actorId !== actor.id && actor.role !== 'ADMIN') {
        throw new RepoError(
          'FORBIDDEN',
          'Audit events must attribute the authenticated actor.',
        );
      }
      if (input.workspaceId !== null) {
        this.db.storeContext.requireWorkspaceMatch(actor, input.workspaceId);
      }
      return this.db.recordAuditEvent(input);
    });
  }

  list(
    query: AccessAuditQuery = {},
    opts?: RepoRequestOptions,
  ): Promise<AccessAuditEvent[]> {
    return this.respondInPromise(() => {
      const actor = this.db.storeContext.requireUser(this.actor);
      const workspaceId = this.db.storeContext.resolveActorWorkspaceId(actor);
      const canView =
        this.db.hasPermission(actor, 'access:manage', workspaceId) ||
        this.db.hasPermission(actor, 'users:manage', workspaceId);
      if (!canView) {
        throw new RepoError(
          'FORBIDDEN',
          'Access audit history is restricted to authorized administrators.',
        );
      }

      const validated = parseOrThrowRepoError(AccessAuditQuerySchema, query);
      const scopedWorkspace =
        actor.role === 'ADMIN'
          ? (validated.workspaceId ?? workspaceId)
          : (actor.workspaceId ?? workspaceId);
      if (scopedWorkspace !== workspaceId) {
        this.db.storeContext.requireWorkspaceMatch(actor, scopedWorkspace);
      }

      const filtered = this.db.accessAuditEvents.filter((event) => {
        if (
          scopedWorkspace !== undefined &&
          event.workspaceId !== scopedWorkspace
        ) {
          return false;
        }
        if (validated.action && event.action !== validated.action) {
          return false;
        }
        if (validated.targetType && event.targetType !== validated.targetType) {
          return false;
        }
        if (validated.targetId && event.targetId !== validated.targetId) {
          return false;
        }
        return true;
      });

      return ObjectUtil.copy(filtered);
    }, opts?.signal);
  }
}
