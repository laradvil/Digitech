import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  TransactionReportQueryInput,
  TransactionReportResult,
} from '@lib/shared-domain';

/** Provider-neutral, read-only access to workspace-scoped transaction reports. */
export abstract class TransactionReportRepo {
  abstract list(
    query: TransactionReportQueryInput,
    opts?: RepoRequestOptions,
  ): Promise<TransactionReportResult>;
}
