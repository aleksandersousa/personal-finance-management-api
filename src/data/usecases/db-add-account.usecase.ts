import {
  AddAccountRequest,
  AddAccountUseCase,
} from '@domain/usecases/add-account.usecase';
import { Account } from '@domain/models/account.model';
import { AccountRepository } from '@/data/protocols/repositories/account-repository';
import { UserRepository } from '@/data/protocols/repositories/user-repository';

const isValidCycleDay = (value: number) =>
  Number.isInteger(value) && value >= 1 && value <= 28;

export class DbAddAccountUseCase implements AddAccountUseCase {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly userRepository: UserRepository,
  ) {}

  async execute(request: AddAccountRequest): Promise<Account> {
    if (!request.userId) {
      throw new Error('User ID is required');
    }
    if (!request.name || request.name.trim().length === 0) {
      throw new Error('Account name is required');
    }
    if (!isValidCycleDay(request.closingDay)) {
      throw new Error('Closing day must be between 1 and 28');
    }
    if (!isValidCycleDay(request.dueDay)) {
      throw new Error('Due day must be between 1 and 28');
    }

    const user = await this.userRepository.findById(request.userId);
    if (!user) {
      throw new Error('User not found');
    }

    const name = request.name.trim();
    const existing = await this.accountRepository.findByUserIdAndName(
      request.userId,
      name,
    );
    if (existing) {
      throw new Error('Account name already exists for this user');
    }

    return this.accountRepository.create({
      userId: request.userId,
      name,
      closingDay: request.closingDay,
      dueDay: request.dueDay,
    });
  }
}
