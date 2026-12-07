import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  AccessAuditEvent,
  AccessAuditQuery,
  RecordAccessAuditInput,
} from '@lib/shared-domain';

export abstract class AccessAuditRepo {
  abstract record(input: RecordAccessAuditInput): Promise<AccessAuditEvent>;
  abstract list(
    query?: AccessAuditQuery,
    opts?: RepoRequestOptions,
  ): Promise<AccessAuditEvent[]>;
}
