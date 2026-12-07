import { Injectable } from '@angular/core';
import {
  parseOrThrow,
  RepoRequestOptions,
  RepositoryError,
} from '@lib/shared-data-access';
import {
  AccessAuditEvent,
  AccessAuditQuery,
  AccessAuditQuerySchema,
  RecordAccessAuditInput,
} from '@lib/shared-domain';
import { ObjectUtil } from '@lib/shared-utils';

import { AccessAuditRepo } from '../../repos/access-audit.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockAccessAuditRepo extends MockBase implements AccessAuditRepo {
  record(input: RecordAccessAuditInput): Promise<AccessAuditEvent> {
    return this.respondInPromise(() => {
      const actor = this.db.storeContext.requireUser(this.actor);
      if (input.actorId !== actor.id && actor.role !== 'ADMIN') {
        throw new RepositoryError(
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
        throw new RepositoryError(
          'FORBIDDEN',
          'Access audit history is restricted to authorized administrators.',
        );
      }

      const validated = parseOrThrow(AccessAuditQuerySchema, query);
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
