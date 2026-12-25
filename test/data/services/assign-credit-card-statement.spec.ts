import {
  assignCreditCardStatement,
  deleteStatementIfEmpty,
} from '@data/services/assign-credit-card-statement';
import { AccountRepository } from '@data/protocols/repositories/account-repository';
import { StatementRepository } from '@data/protocols/repositories/statement-repository';
import { Account, AccountType } from '@domain/models/account.model';
import { Statement, StatementStatus } from '@domain/models/statement.model';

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

describe('assignCreditCardStatement', () => {
  let accountRepository: jest.Mocked<AccountRepository>;
  let statementRepository: jest.Mocked<StatementRepository>;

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
    statementRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdForUser: jest.fn(),
      findByAccountIdAndPeriodEnd: jest.fn(),
      updateStatus: jest.fn(),
      countEntries: jest.fn(),
      delete: jest.fn(),
    };
  });

  it('throws when account is missing', async () => {
    accountRepository.findById.mockResolvedValue(null);

    await expect(
      assignCreditCardStatement(
        accountRepository,
        statementRepository,
        'user-1',
        'acc-1',
        new Date(2026, 2, 2),
      ),
    ).rejects.toThrow('Account not found');
  });

  it('throws when account belongs to another user', async () => {
    accountRepository.findById.mockResolvedValue(
      makeAccount({ userId: 'other-user' }),
    );

    await expect(
      assignCreditCardStatement(
        accountRepository,
        statementRepository,
        'user-1',
        'acc-1',
        new Date(2026, 2, 2),
      ),
    ).rejects.toThrow('Account not found');
  });

  it('throws when account is not a credit card', async () => {
    accountRepository.findById.mockResolvedValue(
      makeAccount({ type: 'CHECKING' as AccountType }),
    );

    await expect(
      assignCreditCardStatement(
        accountRepository,
        statementRepository,
        'user-1',
        'acc-1',
        new Date(2026, 2, 2),
      ),
    ).rejects.toThrow('Account is not a credit card');
  });

  it('reuses the statement for the purchase cycle', async () => {
    const statement = makeStatement();
    accountRepository.findById.mockResolvedValue(makeAccount());
    statementRepository.findByAccountIdAndPeriodEnd.mockResolvedValue(
      statement,
    );

    const result = await assignCreditCardStatement(
      accountRepository,
      statementRepository,
      'user-1',
      'acc-1',
      new Date(2026, 2, 2),
    );

    expect(result).toEqual({
      statementId: statement.id,
      dueDate: statement.dueDate,
    });
    expect(statementRepository.create).not.toHaveBeenCalled();
  });

  it('creates a statement when none exists for the cycle', async () => {
    const created = makeStatement({ id: 'stmt-new' });
    accountRepository.findById.mockResolvedValue(makeAccount());
    statementRepository.findByAccountIdAndPeriodEnd.mockResolvedValue(null);
    statementRepository.create.mockResolvedValue(created);

    const result = await assignCreditCardStatement(
      accountRepository,
      statementRepository,
      'user-1',
      'acc-1',
      new Date(2026, 2, 2),
    );

    expect(statementRepository.create).toHaveBeenCalledWith({
      accountId: 'acc-1',
      userId: 'user-1',
      periodStart: expect.any(Date),
      periodEnd: expect.any(Date),
      dueDate: expect.any(Date),
    });
    expect(result.statementId).toBe('stmt-new');
  });

  it('assigns a purchase made on the closing day to the next statement', async () => {
    const nextStatement = makeStatement({
      id: 'stmt-next',
      periodStart: new Date(2026, 2, 4, 12),
      periodEnd: new Date(2026, 3, 3, 12),
      dueDate: new Date(2026, 3, 10, 12),
    });
    accountRepository.findById.mockResolvedValue(makeAccount());
    statementRepository.findByAccountIdAndPeriodEnd.mockResolvedValue(null);
    statementRepository.create.mockResolvedValue(nextStatement);

    const result = await assignCreditCardStatement(
      accountRepository,
      statementRepository,
      'user-1',
      'acc-1',
      new Date(2026, 2, 3, 12),
    );

    expect(
      statementRepository.findByAccountIdAndPeriodEnd,
    ).toHaveBeenCalledWith('acc-1', new Date(2026, 3, 3, 12));
    expect(statementRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        periodStart: new Date(2026, 2, 4, 12),
        periodEnd: new Date(2026, 3, 3, 12),
        dueDate: new Date(2026, 3, 10, 12),
      }),
    );
    expect(result.statementId).toBe('stmt-next');
  });

  it('skips a paid statement and uses the next open cycle', async () => {
    const paid = makeStatement({
      id: 'stmt-paid',
      status: StatementStatus.PAID,
      paidAt: new Date('2026-03-10'),
    });
    const nextOpen = makeStatement({
      id: 'stmt-open',
      periodStart: new Date(2026, 2, 4, 12),
      periodEnd: new Date(2026, 3, 3, 12),
      dueDate: new Date(2026, 3, 10, 12),
      status: StatementStatus.OPEN,
    });
    accountRepository.findById.mockResolvedValue(makeAccount());
    statementRepository.findByAccountIdAndPeriodEnd
      .mockResolvedValueOnce(paid)
      .mockResolvedValueOnce(nextOpen);

    const result = await assignCreditCardStatement(
      accountRepository,
      statementRepository,
      'user-1',
      'acc-1',
      new Date(2026, 2, 2),
    );

    expect(result.statementId).toBe('stmt-open');
    expect(statementRepository.create).not.toHaveBeenCalled();
    expect(
      statementRepository.findByAccountIdAndPeriodEnd,
    ).toHaveBeenCalledTimes(2);
  });
});

describe('deleteStatementIfEmpty', () => {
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
  });

  it('does nothing without a statement id', async () => {
    await deleteStatementIfEmpty(statementRepository, null);
    await deleteStatementIfEmpty(statementRepository, undefined);

    expect(statementRepository.countEntries).not.toHaveBeenCalled();
    expect(statementRepository.delete).not.toHaveBeenCalled();
  });

  it('keeps the statement when it still has entries', async () => {
    statementRepository.countEntries.mockResolvedValue(2);

    await deleteStatementIfEmpty(statementRepository, 'stmt-1');

    expect(statementRepository.delete).not.toHaveBeenCalled();
  });

  it('deletes the statement when it has no entries', async () => {
    statementRepository.countEntries.mockResolvedValue(0);

    await deleteStatementIfEmpty(statementRepository, 'stmt-1');

    expect(statementRepository.delete).toHaveBeenCalledWith('stmt-1');
  });
});
