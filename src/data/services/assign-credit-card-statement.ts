import { AccountRepository } from '@/data/protocols/repositories/account-repository';
import { StatementRepository } from '@/data/protocols/repositories/statement-repository';
import { calculateCreditCardCycle } from '@domain/credit-card-cycle';
import { AccountType } from '@domain/models/account.model';
import { StatementStatus } from '@domain/models/statement.model';
import { shiftDateToMonth } from '@domain/recurrence';

const MAX_PAID_SKIP = 60;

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

  let purchaseDate = new Date(issueDate);
  for (let attempt = 0; attempt < MAX_PAID_SKIP; attempt++) {
    const cycle = calculateCreditCardCycle(
      purchaseDate,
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
    if (statement.status !== StatementStatus.PAID) {
      return { statementId: statement.id, dueDate: statement.dueDate };
    }
    purchaseDate = shiftDateToMonth(
      purchaseDate,
      purchaseDate.getFullYear(),
      purchaseDate.getMonth() + 1,
    );
  }

  throw new Error('No open credit card statement available');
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
