import { Injectable } from '@angular/core';
import {
  TransactionReportRepo,
  type RepoRequestOptions,
} from '@lib/console-data-access';
import type {
  TransactionReportQueryInput,
  TransactionReportResult,
} from '@lib/console-domain';

import { MockBaseRepo } from './mock-base.repo';

@Injectable()
export class MockTransactionReportRepo
  extends MockBaseRepo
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
