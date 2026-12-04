import { DbGetStatementUseCase } from '@data/usecases/db-get-statement.usecase';
import { StatementRepository } from '@data/protocols/repositories/statement-repository';
import {
  StatementDetails,
  StatementStatus,
} from '@domain/models/statement.model';

const makeDetails = (
  overrides: Partial<StatementDetails> = {},
): StatementDetails => ({
  id: 'stmt-1',
  accountId: 'acc-1',
  userId: 'user-1',
  periodStart: new Date(2026, 1, 4, 12),
  periodEnd: new Date(2026, 2, 3, 12),
  dueDate: new Date(2026, 2, 10, 12),
  status: StatementStatus.OPEN,
  paidAt: null,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  amount: 100,
  entries: [
    {
      id: 'entry-1',
      description: 'Market',
      amount: 100,
      issueDate: new Date(2026, 2, 1),
      categoryId: 'cat-1',
      categoryName: 'Alimentação',
      categoryColor: '#fff',
    },
  ],
  ...overrides,
});

describe('DbGetStatementUseCase', () => {
  let sut: DbGetStatementUseCase;
  let statementRepository: jest.Mocked<StatementRepository>;

  beforeEach(() => {
    statementRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdForUser: jest.fn(),
      findByAccountIdAndPeriodEnd: jest.fn(),
      updateStatus: jest.fn(),
      countEntries: jest.fn(),
      delete: jest.fn(),
    };
    sut = new DbGetStatementUseCase(statementRepository);
  });

  it('throws when id is missing', async () => {
    await expect(sut.execute({ id: '', userId: 'user-1' })).rejects.toThrow(
      'Statement ID is required',
    );
  });

  it('throws when userId is missing', async () => {
    await expect(sut.execute({ id: 'stmt-1', userId: '' })).rejects.toThrow(
      'User ID is required',
    );
  });

  it('throws when statement is missing', async () => {
    statementRepository.findByIdForUser.mockResolvedValue(null);

    await expect(
      sut.execute({ id: 'stmt-1', userId: 'user-1' }),
    ).rejects.toThrow('Statement not found');
  });

  it('throws when statement has no entries', async () => {
    statementRepository.findByIdForUser.mockResolvedValue(
      makeDetails({ entries: [], amount: 0 }),
    );

    await expect(
      sut.execute({ id: 'stmt-1', userId: 'user-1' }),
    ).rejects.toThrow('Statement not found');
  });

  it('returns the statement details', async () => {
    const details = makeDetails();
    statementRepository.findByIdForUser.mockResolvedValue(details);

    await expect(
      sut.execute({ id: 'stmt-1', userId: 'user-1' }),
    ).resolves.toEqual(details);
  });
});
