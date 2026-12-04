import { DbListAccountsUseCase } from '@data/usecases/db-list-accounts.usecase';
import { AccountRepository } from '@data/protocols/repositories/account-repository';
import { Account, AccountType } from '@domain/models/account.model';

describe('DbListAccountsUseCase', () => {
  let sut: DbListAccountsUseCase;
  let accountRepository: jest.Mocked<AccountRepository>;

  beforeEach(() => {
    accountRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByUserId: jest.fn(),
      findByUserIdAndName: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      hasPurchases: jest.fn(),
    };
    sut = new DbListAccountsUseCase(accountRepository);
  });

  it('throws when userId is missing', async () => {
    await expect(sut.execute({ userId: '' })).rejects.toThrow(
      'User ID is required',
    );
  });

  it('returns accounts for the user', async () => {
    const accounts: Account[] = [
      {
        id: 'acc-1',
        userId: 'user-1',
        name: 'Nubank',
        type: AccountType.CREDIT_CARD,
        closingDay: 3,
        dueDay: 10,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
      },
    ];
    accountRepository.findByUserId.mockResolvedValue(accounts);

    await expect(sut.execute({ userId: 'user-1' })).resolves.toEqual(accounts);
    expect(accountRepository.findByUserId).toHaveBeenCalledWith('user-1');
  });
});
