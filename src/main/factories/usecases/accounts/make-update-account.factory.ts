import type { AccountRepository } from '@/data/protocols';
import { DbUpdateAccountUseCase } from '@/data/usecases';

export const makeUpdateAccountFactory = (
  accountRepository: AccountRepository,
) => {
  return new DbUpdateAccountUseCase(accountRepository);
};
