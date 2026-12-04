import {
  UpdateAccountRequest,
  UpdateAccountUseCase,
} from '@domain/usecases/update-account.usecase';
import { Account } from '@domain/models/account.model';
import { AccountRepository } from '@/data/protocols/repositories/account-repository';

const isValidCycleDay = (value: number) =>
  Number.isInteger(value) && value >= 1 && value <= 28;

export class DbUpdateAccountUseCase implements UpdateAccountUseCase {
  constructor(private readonly accountRepository: AccountRepository) {}

  async execute(request: UpdateAccountRequest): Promise<Account> {
    if (!request.id) {
      throw new Error('Account ID is required');
    }
    if (!request.userId) {
      throw new Error('User ID is required');
    }
    if (
      request.closingDay !== undefined &&
      !isValidCycleDay(request.closingDay)
    ) {
      throw new Error('Closing day must be between 1 and 28');
    }
    if (request.dueDay !== undefined && !isValidCycleDay(request.dueDay)) {
      throw new Error('Due day must be between 1 and 28');
    }

    const account = await this.accountRepository.findById(request.id);
    if (!account || account.userId !== request.userId) {
      throw new Error('Account not found');
    }

    const name = request.name?.trim();
    if (name) {
      const existing = await this.accountRepository.findByUserIdAndName(
        request.userId,
        name,
      );
      if (existing && existing.id !== request.id) {
        throw new Error('Account name already exists for this user');
      }
    }

    return this.accountRepository.update(request.id, {
      name,
      closingDay: request.closingDay,
      dueDay: request.dueDay,
    });
  }
}
