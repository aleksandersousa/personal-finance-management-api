import { AccountRepository } from '@/data/protocols/repositories/account-repository';
import { StatementRepository } from '@/data/protocols/repositories/statement-repository';
import { calculateCreditCardCycle } from '@domain/credit-card-cycle';
import { AccountType } from '@domain/models/account.model';

export const assignCreditCardStatement = async (
  accountRepository: AccountRepository,
  statementRepository: StatementRepository,
  userId: string,
  accountId: string,
  issueDate: Date,
): Promise<{ statementId: string; dueDate: Date }> => {
  const account = await accountRepository.findById(accountId);
  if (!account || account.userId !== userId) {
    throw new Error('Account not found');
  }
  if (account.type !== AccountType.CREDIT_CARD) {
    throw new Error('Account is not a credit card');
  }

  const cycle = calculateCreditCardCycle(
    issueDate,
    account.closingDay,
    account.dueDay,
  );
  let statement = await statementRepository.findByAccountIdAndPeriodEnd(
    accountId,
    cycle.periodEnd,
  );
  if (!statement) {
    statement = await statementRepository.create({
      accountId,
      userId,
      periodStart: cycle.periodStart,
      periodEnd: cycle.periodEnd,
      dueDate: cycle.dueDate,
    });
  }

  return { statementId: statement.id, dueDate: statement.dueDate };
};

export const deleteStatementIfEmpty = async (
  statementRepository: StatementRepository,
  statementId: string | null | undefined,
) => {
  if (!statementId) {
    return;
  }
  const count = await statementRepository.countEntries(statementId);
  if (count === 0) {
    await statementRepository.delete(statementId);
  }
};
