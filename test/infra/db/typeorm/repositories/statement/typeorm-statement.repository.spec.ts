import { Repository } from 'typeorm';
import { TypeormStatementRepository } from '@infra/db/typeorm/repositories/typeorm-statement.repository';
import { StatementEntity } from '@infra/db/typeorm/entities/statement.entity';
import { EntryEntity } from '@infra/db/typeorm/entities/entry.entity';
import { StatementStatus } from '@domain/models/statement.model';

describe('TypeormStatementRepository', () => {
  let repository: TypeormStatementRepository;
  let statements: jest.Mocked<Repository<StatementEntity>>;
  let entries: jest.Mocked<Repository<EntryEntity>>;
  let periodQuery: {
    leftJoinAndSelect: jest.Mock;
    where: jest.Mock;
    andWhere: jest.Mock;
    getOne: jest.Mock;
  };

  const entity = {
    id: 'statement-1',
    accountId: 'account-1',
    userId: 'user-1',
    periodStart: new Date('2026-03-04T00:00:00.000Z'),
    periodEnd: new Date('2026-04-03T00:00:00.000Z'),
    dueDate: new Date('2026-04-10T00:00:00.000Z'),
    status: StatementStatus.OPEN,
    paidAt: null,
    createdAt: new Date('2026-03-04T00:00:00.000Z'),
    updatedAt: new Date('2026-03-04T00:00:00.000Z'),
    account: { name: 'Nubank' },
  } as StatementEntity;

  beforeEach(() => {
    periodQuery = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    };
    statements = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(periodQuery),
    } as any;
    entries = {
      count: jest.fn(),
    } as any;
    repository = new TypeormStatementRepository(statements, entries);
  });

  it('should create an open statement', async () => {
    statements.create.mockReturnValue(entity);
    statements.save.mockResolvedValue(entity);

    const periodStart = new Date('2026-03-04T00:00:00.000Z');
    const periodEnd = new Date('2026-04-03T00:00:00.000Z');
    const dueDate = new Date('2026-04-10T00:00:00.000Z');
    const result = await repository.create({
      accountId: 'account-1',
      userId: 'user-1',
      periodStart,
      periodEnd,
      dueDate,
    });

    expect(statements.create).toHaveBeenCalledWith({
      accountId: 'account-1',
      userId: 'user-1',
      periodStart,
      periodEnd,
      dueDate,
      status: StatementStatus.OPEN,
      paidAt: null,
    });
    expect(result.status).toBe(StatementStatus.OPEN);
    expect(result.accountName).toBe('Nubank');
    expect(result.paidAt).toBeNull();
  });

  it('should find a statement by id', async () => {
    statements.findOne.mockResolvedValue(entity);

    const result = await repository.findById('statement-1');

    expect(statements.findOne).toHaveBeenCalledWith({
      where: { id: 'statement-1' },
      relations: ['account'],
    });
    expect(result?.id).toBe('statement-1');
  });

  it('should return null when the statement id does not exist', async () => {
    statements.findOne.mockResolvedValue(null);

    await expect(repository.findById('missing')).resolves.toBeNull();
  });

  it('should return statement details sorted by issue date', async () => {
    statements.findOne.mockResolvedValue({
      ...entity,
      entries: [
        {
          id: 'later',
          description: 'Later',
          amount: '20.5',
          issueDate: new Date('2026-03-20T00:00:00.000Z'),
          categoryId: null,
          category: null,
        },
        {
          id: 'earlier',
          description: 'Earlier',
          amount: 10,
          issueDate: new Date('2026-03-05T00:00:00.000Z'),
          categoryId: 'category-1',
          category: { name: 'Food', color: '#FF0000' },
        },
      ],
    } as StatementEntity);

    const result = await repository.findByIdForUser('statement-1', 'user-1');

    expect(statements.findOne).toHaveBeenCalledWith({
      where: { id: 'statement-1', userId: 'user-1' },
      relations: ['account', 'entries', 'entries.category'],
    });
    expect(result?.amount).toBe(30.5);
    expect(result?.entries.map(entry => entry.id)).toEqual([
      'earlier',
      'later',
    ]);
    expect(result?.entries[0]).toMatchObject({
      categoryName: 'Food',
      categoryColor: '#FF0000',
    });
    expect(result?.entries[1]).toMatchObject({
      categoryName: null,
      categoryColor: null,
      amount: 20.5,
    });
  });

  it('should return an empty purchase list when the statement has no entries', async () => {
    statements.findOne.mockResolvedValue({ ...entity, entries: undefined });

    const result = await repository.findByIdForUser('statement-1', 'user-1');

    expect(result?.amount).toBe(0);
    expect(result?.entries).toEqual([]);
  });

  it('should return null when the statement does not belong to the user', async () => {
    statements.findOne.mockResolvedValue(null);

    await expect(
      repository.findByIdForUser('statement-1', 'other-user'),
    ).resolves.toBeNull();
  });

  it('should find a statement by account and period end date', async () => {
    periodQuery.getOne.mockResolvedValue(entity);
    const periodEnd = new Date(2026, 2, 15);

    const result = await repository.findByAccountIdAndPeriodEnd(
      'account-1',
      periodEnd,
    );

    expect(periodQuery.andWhere).toHaveBeenCalledWith(
      'statement.periodEnd = :periodEnd',
      { periodEnd: '2026-03-15' },
    );
    expect(result?.id).toBe('statement-1');
  });

  it('should return null when the period has no statement', async () => {
    await expect(
      repository.findByAccountIdAndPeriodEnd('account-1', new Date(2026, 0, 1)),
    ).resolves.toBeNull();
  });

  it('should update the payment status', async () => {
    const paidAt = new Date('2026-04-10T12:00:00.000Z');
    statements.update.mockResolvedValue({ affected: 1 } as any);
    statements.findOne.mockResolvedValue({
      ...entity,
      status: StatementStatus.PAID,
      paidAt,
    });

    const result = await repository.updateStatus(
      'statement-1',
      StatementStatus.PAID,
      paidAt,
    );

    expect(statements.update).toHaveBeenCalledWith('statement-1', {
      status: StatementStatus.PAID,
      paidAt,
    });
    expect(result.status).toBe(StatementStatus.PAID);
    expect(result.paidAt).toBe(paidAt);
  });

  it('should throw when the status update cannot reload the statement', async () => {
    statements.update.mockResolvedValue({ affected: 0 } as any);
    statements.findOne.mockResolvedValue(null);

    await expect(
      repository.updateStatus('missing', StatementStatus.PAID, new Date()),
    ).rejects.toThrow('Statement not found');
  });

  it('should count entries of a statement', async () => {
    entries.count.mockResolvedValue(4);

    await expect(repository.countEntries('statement-1')).resolves.toBe(4);
    expect(entries.count).toHaveBeenCalledWith({
      where: { statementId: 'statement-1' },
    });
  });

  it('should delete a statement', async () => {
    statements.delete.mockResolvedValue({ affected: 1 } as any);

    await repository.delete('statement-1');

    expect(statements.delete).toHaveBeenCalledWith('statement-1');
  });
});
