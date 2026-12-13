import type {
  AccessAuditEvent,
  AccessAuditQuery,
  RecordAccessAuditInput,
} from '@console/domain';

import type { RepoRequestOptions } from '../models/repo-options';

export abstract class AccessAuditRepo {
  abstract record(input: RecordAccessAuditInput): Promise<AccessAuditEvent>;
  abstract list(
    query?: AccessAuditQuery,
    opts?: RepoRequestOptions,
  ): Promise<AccessAuditEvent[]>;
}
