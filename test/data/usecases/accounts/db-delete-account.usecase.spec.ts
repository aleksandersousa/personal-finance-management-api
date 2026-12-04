import { DbDeleteAccountUseCase } from '@data/usecases/db-delete-account.usecase';
import { AccountRepository } from '@data/protocols/repositories/account-repository';
import { Account, AccountType } from '@domain/models/account.model';

const makeAccount = (): Account => ({
  id: 'acc-1',
  userId: 'user-1',
  name: 'Nubank',
  type: AccountType.CREDIT_CARD,
  closingDay: 3,
  dueDay: 10,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
});

describe('DbDeleteAccountUseCase', () => {
  let sut: DbDeleteAccountUseCase;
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
    sut = new DbDeleteAccountUseCase(accountRepository);
  });

  it('throws when id is missing', async () => {
    await expect(sut.execute({ id: '', userId: 'user-1' })).rejects.toThrow(
      'Account ID is required',
    );
  });

  it('throws when userId is missing', async () => {
    await expect(sut.execute({ id: 'acc-1', userId: '' })).rejects.toThrow(
      'User ID is required',
    );
  });

  it('throws when account is missing', async () => {
    accountRepository.findById.mockResolvedValue(null);

    await expect(
      sut.execute({ id: 'acc-1', userId: 'user-1' }),
    ).rejects.toThrow('Account not found');
  });

  it('throws when the account has purchases', async () => {
    accountRepository.findById.mockResolvedValue(makeAccount());
    accountRepository.hasPurchases.mockResolvedValue(true);

    await expect(
      sut.execute({ id: 'acc-1', userId: 'user-1' }),
    ).rejects.toThrow('Cannot delete account with existing purchases');
  });

  it('deletes the account when it has no purchases', async () => {
    accountRepository.findById.mockResolvedValue(makeAccount());
    accountRepository.hasPurchases.mockResolvedValue(false);
    accountRepository.delete.mockResolvedValue();

    const result = await sut.execute({ id: 'acc-1', userId: 'user-1' });

    expect(accountRepository.delete).toHaveBeenCalledWith('acc-1');
    expect(result.deletedAt).toBeInstanceOf(Date);
  });
});
