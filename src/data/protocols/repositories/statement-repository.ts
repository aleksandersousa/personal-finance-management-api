import {
  Statement,
  StatementCreateData,
  StatementDetails,
  StatementStatus,
} from '@domain/models/statement.model';

export interface StatementRepository {
  create(data: StatementCreateData): Promise<Statement>;
  findById(id: string): Promise<Statement | null>;
  findByIdForUser(id: string, userId: string): Promise<StatementDetails | null>;
  findByAccountIdAndPeriodEnd(
    accountId: string,
    periodEnd: Date,
  ): Promise<Statement | null>;
  updateStatus(
    id: string,
    status: StatementStatus,
    paidAt: Date | null,
  ): Promise<Statement>;
  countEntries(statementId: string): Promise<number>;
  delete(id: string): Promise<void>;
}
