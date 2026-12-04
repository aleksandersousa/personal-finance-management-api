import type { StatementRepository, UserRepository } from '@/data/protocols';
import { DbToggleStatementPaymentStatusUseCase } from '@/data/usecases';

export const makeToggleStatementPaymentStatusFactory = (
  statementRepository: StatementRepository,
  userRepository: UserRepository,
) => {
  return new DbToggleStatementPaymentStatusUseCase(
    statementRepository,
    userRepository,
  );
};
