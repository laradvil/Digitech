import type {
  TransactionReportQueryInput,
  TransactionReportResult,
} from '@lib/console-domain';

import type { RepoRequestOptions } from '../models/repo-options';

/** Provider-neutral, read-only access to workspace-scoped transaction reports. */
export abstract class TransactionReportRepo {
  abstract list(
    query: TransactionReportQueryInput,
    opts?: RepoRequestOptions,
  ): Promise<TransactionReportResult>;
}
