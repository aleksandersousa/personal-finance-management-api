import type { StatementRepository } from '@/data/protocols';
import { DbGetStatementUseCase } from '@/data/usecases';

export const makeGetStatementFactory = (
  statementRepository: StatementRepository,
) => {
  return new DbGetStatementUseCase(statementRepository);
};
