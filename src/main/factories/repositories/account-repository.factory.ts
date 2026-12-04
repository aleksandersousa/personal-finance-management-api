import { Repository } from 'typeorm';
import { TypeormAccountRepository } from '@infra/db/typeorm/repositories';
import { AccountEntity } from '@infra/db/typeorm/entities/account.entity';
import { StatementEntity } from '@infra/db/typeorm/entities/statement.entity';

export const makeAccountRepository = (
  accountRepository: Repository<AccountEntity>,
  statementRepository: Repository<StatementEntity>,
): TypeormAccountRepository => {
  return new TypeormAccountRepository(accountRepository, statementRepository);
};
