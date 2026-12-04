import { DbUpdateAccountUseCase } from '@data/usecases/db-update-account.usecase';
import { AccountRepository } from '@data/protocols/repositories/account-repository';
import { Account, AccountType } from '@domain/models/account.model';

const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: 'acc-1',
  userId: 'user-1',
  name: 'Nubank',
  type: AccountType.CREDIT_CARD,
  closingDay: 3,
  dueDay: 10,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  ...overrides,
});

describe('DbUpdateAccountUseCase', () => {
  let sut: DbUpdateAccountUseCase;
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
    sut = new DbUpdateAccountUseCase(accountRepository);
  });

  it('throws when id is missing', async () => {
    await expect(
      sut.execute({ id: '', userId: 'user-1', name: 'Nubank' }),
    ).rejects.toThrow('Account ID is required');
  });

  it('throws when userId is missing', async () => {
    await expect(
      sut.execute({ id: 'acc-1', userId: '', name: 'Nubank' }),
    ).rejects.toThrow('User ID is required');
  });

  it('throws when closing day is invalid', async () => {
    await expect(
      sut.execute({ id: 'acc-1', userId: 'user-1', closingDay: 29 }),
    ).rejects.toThrow('Closing day must be between 1 and 28');
  });

  it('throws when due day is invalid', async () => {
    await expect(
      sut.execute({ id: 'acc-1', userId: 'user-1', dueDay: 0 }),
    ).rejects.toThrow('Due day must be between 1 and 28');
  });

  it('throws when account is missing', async () => {
    accountRepository.findById.mockResolvedValue(null);

    await expect(
      sut.execute({ id: 'acc-1', userId: 'user-1', name: 'Nubank' }),
    ).rejects.toThrow('Account not found');
  });

  it('throws when the name belongs to another account', async () => {
    accountRepository.findById.mockResolvedValue(makeAccount());
    accountRepository.findByUserIdAndName.mockResolvedValue(
      makeAccount({ id: 'acc-2', name: 'Inter' }),
    );

    await expect(
      sut.execute({ id: 'acc-1', userId: 'user-1', name: 'Inter' }),
    ).rejects.toThrow('Account name already exists for this user');
  });

  it('updates the account', async () => {
    const updated = makeAccount({ name: 'Inter', closingDay: 5 });
    accountRepository.findById.mockResolvedValue(makeAccount());
    accountRepository.findByUserIdAndName.mockResolvedValue(null);
    accountRepository.update.mockResolvedValue(updated);

    const result = await sut.execute({
      id: 'acc-1',
      userId: 'user-1',
      name: '  Inter  ',
      closingDay: 5,
      dueDay: 12,
    });

    expect(accountRepository.update).toHaveBeenCalledWith('acc-1', {
      name: 'Inter',
      closingDay: 5,
      dueDay: 12,
    });
    expect(result).toEqual(updated);
  });
});
