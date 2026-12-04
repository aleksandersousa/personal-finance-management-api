import type { AccountRepository } from '@/data/protocols';
import { DbDeleteAccountUseCase } from '@/data/usecases';

export const makeDeleteAccountFactory = (
  accountRepository: AccountRepository,
) => {
  return new DbDeleteAccountUseCase(accountRepository);
};
