import { Injectable } from '@angular/core';
import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  TransactionReportQueryInput,
  TransactionReportResult,
} from '@lib/shared-domain';

import { TransactionReportRepo } from '../../repos/transaction-report.repo';
import { MockBase } from '../mock-base';

@Injectable()
export class MockTransactionReportRepo
  extends MockBase
  implements TransactionReportRepo
{
  list(
    query: TransactionReportQueryInput,
    opts?: RepoRequestOptions,
  ): Promise<TransactionReportResult> {
    return this.respondInPromise(
      () => this.db.getTransactionReports(query, this.actor),
      opts?.signal,
    );
  }
}
