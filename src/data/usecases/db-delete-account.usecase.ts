import {
  DeleteAccountRequest,
  DeleteAccountResponse,
  DeleteAccountUseCase,
} from '@domain/usecases/delete-account.usecase';
import { AccountRepository } from '@/data/protocols/repositories/account-repository';

export class DbDeleteAccountUseCase implements DeleteAccountUseCase {
  constructor(private readonly accountRepository: AccountRepository) {}

  async execute(request: DeleteAccountRequest): Promise<DeleteAccountResponse> {
    if (!request.id) {
      throw new Error('Account ID is required');
    }
    if (!request.userId) {
      throw new Error('User ID is required');
    }

    const account = await this.accountRepository.findById(request.id);
    if (!account || account.userId !== request.userId) {
      throw new Error('Account not found');
    }

    const hasPurchases = await this.accountRepository.hasPurchases(request.id);
    if (hasPurchases) {
      throw new Error('Cannot delete account with existing purchases');
    }

    await this.accountRepository.delete(request.id);
    return { deletedAt: new Date() };
  }
}
