import {
  ListAccountsRequest,
  ListAccountsUseCase,
} from '@domain/usecases/list-accounts.usecase';
import { Account } from '@domain/models/account.model';
import { AccountRepository } from '@/data/protocols/repositories/account-repository';

export class DbListAccountsUseCase implements ListAccountsUseCase {
  constructor(private readonly accountRepository: AccountRepository) {}

  async execute(request: ListAccountsRequest): Promise<Account[]> {
    if (!request.userId) {
      throw new Error('User ID is required');
    }
    return this.accountRepository.findByUserId(request.userId);
  }
}
