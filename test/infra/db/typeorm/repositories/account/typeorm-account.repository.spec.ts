import { Repository } from 'typeorm';
import { TypeormAccountRepository } from '@infra/db/typeorm/repositories/typeorm-account.repository';
import { AccountEntity } from '@infra/db/typeorm/entities/account.entity';
import { StatementEntity } from '@infra/db/typeorm/entities/statement.entity';
import { AccountType } from '@domain/models/account.model';

describe('TypeormAccountRepository', () => {
  let repository: TypeormAccountRepository;
  let accounts: jest.Mocked<Repository<AccountEntity>>;
  let statements: jest.Mocked<Repository<StatementEntity>>;
  let purchaseCount: jest.Mock;

  const entity = {
    id: 'account-1',
    userId: 'user-1',
    name: 'Nubank',
    type: AccountType.CREDIT_CARD,
    closingDay: 3,
    dueDay: 10,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  } as AccountEntity;

  beforeEach(() => {
    purchaseCount = jest.fn().mockResolvedValue(0);
    accounts = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as any;
    statements = {
      createQueryBuilder: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getCount: purchaseCount,
      }),
    } as any;
    repository = new TypeormAccountRepository(accounts, statements);
  });

  it('should create a credit card account', async () => {
    accounts.create.mockReturnValue(entity);
    accounts.save.mockResolvedValue(entity);

    const result = await repository.create({
      userId: 'user-1',
      name: 'Nubank',
      closingDay: 3,
      dueDay: 10,
    });

    expect(accounts.create).toHaveBeenCalledWith({
      userId: 'user-1',
      name: 'Nubank',
      type: AccountType.CREDIT_CARD,
      closingDay: 3,
      dueDay: 10,
    });
    expect(result).toEqual({
      id: entity.id,
      userId: entity.userId,
      name: entity.name,
      type: entity.type,
      closingDay: entity.closingDay,
      dueDay: entity.dueDay,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  });

  it('should find an account by id', async () => {
    accounts.findOne.mockResolvedValue(entity);

    await expect(repository.findById('account-1')).resolves.toMatchObject({
      id: 'account-1',
    });
    expect(accounts.findOne).toHaveBeenCalledWith({
      where: { id: 'account-1' },
    });
  });

  it('should return null when the account id does not exist', async () => {
    accounts.findOne.mockResolvedValue(null);

    await expect(repository.findById('missing')).resolves.toBeNull();
  });

  it('should list accounts of a user ordered by name', async () => {
    accounts.find.mockResolvedValue([entity]);

    const result = await repository.findByUserId('user-1');

    expect(accounts.find).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      order: { name: 'ASC' },
    });
    expect(result).toHaveLength(1);
  });

  it('should find an account by user and name', async () => {
    accounts.findOne.mockResolvedValue(entity);

    const result = await repository.findByUserIdAndName('user-1', 'Nubank');

    expect(result?.name).toBe('Nubank');
    expect(accounts.findOne).toHaveBeenCalledWith({
      where: { userId: 'user-1', name: 'Nubank' },
    });
  });

  it('should return null when the name is not used by the user', async () => {
    accounts.findOne.mockResolvedValue(null);

    await expect(
      repository.findByUserIdAndName('user-1', 'Missing'),
    ).resolves.toBeNull();
  });

  it('should update only the provided fields', async () => {
    accounts.update.mockResolvedValue({ affected: 1 } as any);
    accounts.findOne.mockResolvedValue({ ...entity, name: 'Inter' });

    const result = await repository.update('account-1', { name: 'Inter' });

    expect(accounts.update).toHaveBeenCalledWith('account-1', {
      name: 'Inter',
    });
    expect(result.name).toBe('Inter');
  });

  it('should throw when the updated account no longer exists', async () => {
    accounts.update.mockResolvedValue({ affected: 1 } as any);
    accounts.findOne.mockResolvedValue(null);

    await expect(
      repository.update('account-1', { closingDay: 5, dueDay: 12 }),
    ).rejects.toThrow('Account not found');
    expect(accounts.update).toHaveBeenCalledWith('account-1', {
      closingDay: 5,
      dueDay: 12,
    });
  });

  it('should delete an account', async () => {
    accounts.delete.mockResolvedValue({ affected: 1 } as any);

    await expect(repository.delete('account-1')).resolves.toBeUndefined();
    expect(accounts.delete).toHaveBeenCalledWith('account-1');
  });

  it('should throw when deleting a missing account', async () => {
    accounts.delete.mockResolvedValue({ affected: 0 } as any);

    await expect(repository.delete('missing')).rejects.toThrow(
      'Account not found',
    );
  });

  it('should report purchases linked to the account statements', async () => {
    purchaseCount.mockResolvedValue(2);

    await expect(repository.hasPurchases('account-1')).resolves.toBe(true);

    purchaseCount.mockResolvedValue(0);
    await expect(repository.hasPurchases('account-1')).resolves.toBe(false);
  });
});
