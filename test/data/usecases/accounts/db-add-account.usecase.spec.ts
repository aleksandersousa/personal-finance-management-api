import { DbAddAccountUseCase } from '@data/usecases/db-add-account.usecase';
import { AccountRepository } from '@data/protocols/repositories/account-repository';
import { UserRepository } from '@data/protocols/repositories/user-repository';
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

describe('DbAddAccountUseCase', () => {
  let sut: DbAddAccountUseCase;
  let accountRepository: jest.Mocked<AccountRepository>;
  let userRepository: jest.Mocked<UserRepository>;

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
    userRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByEmail: jest.fn(),
      update: jest.fn(),
    };
    sut = new DbAddAccountUseCase(accountRepository, userRepository);
  });

  it('throws when userId is missing', async () => {
    await expect(
      sut.execute({ userId: '', name: 'Nubank', closingDay: 3, dueDay: 10 }),
    ).rejects.toThrow('User ID is required');
  });

  it('throws when name is empty', async () => {
    await expect(
      sut.execute({
        userId: 'user-1',
        name: '   ',
        closingDay: 3,
        dueDay: 10,
      }),
    ).rejects.toThrow('Account name is required');
  });

  it('throws when closing day is invalid', async () => {
    await expect(
      sut.execute({
        userId: 'user-1',
        name: 'Nubank',
        closingDay: 29,
        dueDay: 10,
      }),
    ).rejects.toThrow('Closing day must be between 1 and 28');
  });

  it('throws when due day is invalid', async () => {
    await expect(
      sut.execute({
        userId: 'user-1',
        name: 'Nubank',
        closingDay: 3,
        dueDay: 0,
      }),
    ).rejects.toThrow('Due day must be between 1 and 28');
  });

  it('throws when user does not exist', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(
      sut.execute({
        userId: 'user-1',
        name: 'Nubank',
        closingDay: 3,
        dueDay: 10,
      }),
    ).rejects.toThrow('User not found');
  });

  it('throws when the name already exists', async () => {
    userRepository.findById.mockResolvedValue({ id: 'user-1' } as any);
    accountRepository.findByUserIdAndName.mockResolvedValue(makeAccount());

    await expect(
      sut.execute({
        userId: 'user-1',
        name: 'Nubank',
        closingDay: 3,
        dueDay: 10,
      }),
    ).rejects.toThrow('Account name already exists for this user');
  });

  it('creates the account with a trimmed name', async () => {
    const created = makeAccount();
    userRepository.findById.mockResolvedValue({ id: 'user-1' } as any);
    accountRepository.findByUserIdAndName.mockResolvedValue(null);
    accountRepository.create.mockResolvedValue(created);

    const result = await sut.execute({
      userId: 'user-1',
      name: '  Nubank  ',
      closingDay: 3,
      dueDay: 10,
    });

    expect(accountRepository.create).toHaveBeenCalledWith({
      userId: 'user-1',
      name: 'Nubank',
      closingDay: 3,
      dueDay: 10,
    });
    expect(result).toEqual(created);
  });
});
