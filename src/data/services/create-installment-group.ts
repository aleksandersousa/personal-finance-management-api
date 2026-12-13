import { randomUUID } from 'node:crypto';
import { EntryModel } from '@domain/models/entry.model';
import { splitInstallmentAmounts } from '@domain/installment-amounts';
import { shiftDateToMonth } from '@domain/recurrence';
import { AccountRepository } from '@/data/protocols/repositories/account-repository';
import { EntryRepository } from '@/data/protocols/repositories/entry-repository';
import { StatementRepository } from '@/data/protocols/repositories/statement-repository';
import { assignCreditCardStatement } from './assign-credit-card-statement';

export const createInstallmentGroup = async (params: {
  entryRepository: EntryRepository;
  accountRepository: AccountRepository;
  statementRepository: StatementRepository;
  userId: string;
  accountId: string;
  description: string;
  amount: number;
  categoryId: string | null;
  issueDate: Date;
  installmentCount: number;
  groupId?: string;
}): Promise<EntryModel> => {
  const amounts = splitInstallmentAmounts(
    params.amount,
    params.installmentCount,
  );
  const groupId = params.groupId ?? randomUUID();
  const usedStatementIds = new Set<string>();
  let monthOffset = 0;
  let firstEntry: EntryModel | null = null;
  const issueDate = new Date(params.issueDate);
  issueDate.setHours(0, 0, 0, 0);

  for (let index = 0; index < params.installmentCount; index++) {
    let assigned: { statementId: string; dueDate: Date } | undefined;
    while (monthOffset < 60) {
      const purchaseDate = shiftDateToMonth(
        issueDate,
        issueDate.getFullYear(),
        issueDate.getMonth() + monthOffset,
      );
      assigned = await assignCreditCardStatement(
        params.accountRepository,
        params.statementRepository,
        params.userId,
        params.accountId,
        purchaseDate,
      );
      monthOffset += 1;
      if (!usedStatementIds.has(assigned.statementId)) {
        break;
      }
    }
    if (!assigned || usedStatementIds.has(assigned.statementId)) {
      throw new Error('No open credit card statement available');
    }
    usedStatementIds.add(assigned.statementId);
    const created = await params.entryRepository.create({
      userId: params.userId,
      description: params.description.trim(),
      amount: amounts[index],
      issueDate: params.issueDate,
      dueDate: new Date(assigned.dueDate),
      recurrenceId: null,
      categoryId: params.categoryId,
      statementId: assigned.statementId,
      installmentGroupId: groupId,
      installmentNumber: index + 1,
      installmentCount: params.installmentCount,
    });
    if (!firstEntry) {
      firstEntry = created;
    }
  }

  return firstEntry as EntryModel;
};
