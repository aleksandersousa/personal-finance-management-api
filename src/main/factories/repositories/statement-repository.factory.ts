import { Repository } from 'typeorm';
import { TypeormStatementRepository } from '@infra/db/typeorm/repositories';
import { StatementEntity } from '@infra/db/typeorm/entities/statement.entity';
import { EntryEntity } from '@infra/db/typeorm/entities/entry.entity';

export const makeStatementRepository = (
  statementRepository: Repository<StatementEntity>,
  entryRepository: Repository<EntryEntity>,
): TypeormStatementRepository => {
  return new TypeormStatementRepository(statementRepository, entryRepository);
};
