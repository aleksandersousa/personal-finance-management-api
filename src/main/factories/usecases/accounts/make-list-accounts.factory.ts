import type { AccountRepository } from '@/data/protocols';
import { DbListAccountsUseCase } from '@/data/usecases';

export const makeListAccountsFactory = (
  accountRepository: AccountRepository,
) => {
  return new DbListAccountsUseCase(accountRepository);
};
