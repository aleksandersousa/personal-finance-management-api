import type { AccountRepository, UserRepository } from '@/data/protocols';
import { DbAddAccountUseCase } from '@/data/usecases';

export const makeAddAccountFactory = (
  accountRepository: AccountRepository,
  userRepository: UserRepository,
) => {
  return new DbAddAccountUseCase(accountRepository, userRepository);
};
