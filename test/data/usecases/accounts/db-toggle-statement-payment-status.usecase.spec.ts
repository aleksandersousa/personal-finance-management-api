import { DbToggleStatementPaymentStatusUseCase } from '@data/usecases/db-toggle-statement-payment-status.usecase';
import { StatementRepository } from '@data/protocols/repositories/statement-repository';
import { UserRepository } from '@data/protocols/repositories/user-repository';
import {
  Statement,
  StatementDetails,
  StatementStatus,
} from '@domain/models/statement.model';

const makeDetails = (): StatementDetails => ({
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
});

const makeStatement = (overrides: Partial<Statement> = {}): Statement => ({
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
  ...overrides,
});

describe('DbToggleStatementPaymentStatusUseCase', () => {
  let sut: DbToggleStatementPaymentStatusUseCase;
  let statementRepository: jest.Mocked<StatementRepository>;
  let userRepository: jest.Mocked<UserRepository>;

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
    userRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByEmail: jest.fn(),
      update: jest.fn(),
    };
    sut = new DbToggleStatementPaymentStatusUseCase(
      statementRepository,
      userRepository,
    );
  });

  it('throws when userId is missing', async () => {
    await expect(
      sut.execute({ userId: '', statementId: 'stmt-1', isPaid: true }),
    ).rejects.toThrow('User ID is required');
  });

  it('throws when statementId is missing', async () => {
    await expect(
      sut.execute({ userId: 'user-1', statementId: '', isPaid: true }),
    ).rejects.toThrow('Statement ID is required');
  });

  it('throws when user does not exist', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(
      sut.execute({
        userId: 'user-1',
        statementId: 'stmt-1',
        isPaid: true,
      }),
    ).rejects.toThrow('User not found');
  });

  it('throws when statement is missing', async () => {
    userRepository.findById.mockResolvedValue({ id: 'user-1' } as any);
    statementRepository.findByIdForUser.mockResolvedValue(null);

    await expect(
      sut.execute({
        userId: 'user-1',
        statementId: 'stmt-1',
        isPaid: true,
      }),
    ).rejects.toThrow('Statement not found');
  });

  it('marks the statement as paid', async () => {
    const paidAt = new Date('2026-03-10T12:00:00.000Z');
    userRepository.findById.mockResolvedValue({ id: 'user-1' } as any);
    statementRepository.findByIdForUser.mockResolvedValue(makeDetails());
    statementRepository.updateStatus.mockResolvedValue(
      makeStatement({ status: StatementStatus.PAID, paidAt }),
    );

    const result = await sut.execute({
      userId: 'user-1',
      statementId: 'stmt-1',
      isPaid: true,
    });

    expect(statementRepository.updateStatus).toHaveBeenCalledWith(
      'stmt-1',
      StatementStatus.PAID,
      expect.any(Date),
    );
    expect(result).toEqual({
      statementId: 'stmt-1',
      isPaid: true,
      paidAt,
    });
  });

  it('marks the statement as open', async () => {
    userRepository.findById.mockResolvedValue({ id: 'user-1' } as any);
    statementRepository.findByIdForUser.mockResolvedValue(makeDetails());
    statementRepository.updateStatus.mockResolvedValue(
      makeStatement({ status: StatementStatus.OPEN, paidAt: null }),
    );

    const result = await sut.execute({
      userId: 'user-1',
      statementId: 'stmt-1',
      isPaid: false,
    });

    expect(statementRepository.updateStatus).toHaveBeenCalledWith(
      'stmt-1',
      StatementStatus.OPEN,
      null,
    );
    expect(result.isPaid).toBe(false);
    expect(result.paidAt).toBeNull();
  });
});
