import { DbAddEntryUseCase } from '@data/usecases';
import { AccountRepository } from '@data/protocols/repositories/account-repository';
import { StatementRepository } from '@data/protocols/repositories/statement-repository';
import {
  CategoryRepositoryStub,
  EntryRepositoryStub,
  UserRepositoryStub,
} from '@test/data/mocks/repositories';
import {
  MockEntryFactory,
  MockUserFactory,
  MockCategoryFactory,
} from '@test/domain/mocks/models';
import { CategoryType } from '@domain/models';
import { AccountType } from '@domain/models/account.model';
import { Statement, StatementStatus } from '@domain/models/statement.model';
import { calculateCreditCardCycle } from '@domain/credit-card-cycle';

describe('DbAddEntryUseCase', () => {
  let sut: DbAddEntryUseCase;
  let entryRepositoryStub: EntryRepositoryStub;
  let userRepositoryStub: UserRepositoryStub;
  let categoryRepositoryStub: CategoryRepositoryStub;

  beforeEach(() => {
    entryRepositoryStub = new EntryRepositoryStub();
    userRepositoryStub = new UserRepositoryStub();
    categoryRepositoryStub = new CategoryRepositoryStub();

    sut = new DbAddEntryUseCase(
      entryRepositoryStub,
      userRepositoryStub,
      categoryRepositoryStub,
    );
  });

  afterEach(() => {
    entryRepositoryStub.clear();
    userRepositoryStub.clear();
    categoryRepositoryStub.clear();
  });

  describe('execute', () => {
    const mockUser = MockUserFactory.create({
      id: 'valid-user-id',
      name: 'John Doe',
      email: 'john@example.com',
    });

    const mockCategory = MockCategoryFactory.create({
      id: 'valid-category-id',
      name: 'Salary',
      type: CategoryType.INCOME,
    });

    const mockRequest = MockEntryFactory.createAddRequest({
      userId: 'valid-user-id',
      description: 'Salary - January 2025',
      amount: 5000,
      categoryId: 'valid-category-id',
      issueDate: new Date('2025-01-15'),
      dueDate: new Date('2025-01-15'),
      recurrenceId: 'recurrence-1',
    });

    it('should create an entry successfully', async () => {
      // Arrange
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([mockCategory], mockUser.id);

      // Act
      const result = await sut.execute(mockRequest);

      // Assert
      expect(result).toHaveProperty('id');
      expect(result.description).toBe(mockRequest.description);
      expect(result.amount).toBe(mockRequest.amount);
      expect(result.userId).toBe(mockRequest.userId);
      expect(result.categoryId).toBe(mockRequest.categoryId);

      // Verify repository interactions
      expect(entryRepositoryStub.getCount()).toBe(2);
      expect(userRepositoryStub.hasUser(mockUser.id)).toBe(true);
      expect(categoryRepositoryStub.hasCategory(mockCategory.id)).toBe(true);
    });

    it('should throw error if user not found', async () => {
      // Arrange
      categoryRepositoryStub.seed([mockCategory], mockUser.id);
      // User not seeded - simulates user not found

      // Act & Assert
      await expect(sut.execute(mockRequest)).rejects.toThrow('User not found');
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should throw error if category not found', async () => {
      // Arrange
      userRepositoryStub.seed([mockUser]);
      // Category not seeded - simulates category not found

      // Act & Assert
      await expect(sut.execute(mockRequest)).rejects.toThrow(
        'Category not found',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should throw error if category does not belong to user', async () => {
      // Arrange
      const categoryFromOtherUser = MockCategoryFactory.create({
        id: 'valid-category-id',
        name: 'Other User Category',
      });

      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([categoryFromOtherUser], 'other-user-id');

      // Act & Assert
      await expect(sut.execute(mockRequest)).rejects.toThrow(
        'Category does not belong to the user',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should throw error if amount is zero', async () => {
      // Arrange
      const invalidRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        amount: 0,
      });

      // Act & Assert
      await expect(sut.execute(invalidRequest)).rejects.toThrow(
        'Amount must be greater than zero',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should throw error if amount is negative', async () => {
      // Arrange
      const invalidRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        amount: -100,
      });

      // Act & Assert
      await expect(sut.execute(invalidRequest)).rejects.toThrow(
        'Amount must be greater than zero',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should throw error if description is empty', async () => {
      // Arrange
      const invalidRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        description: '',
      });

      // Act & Assert
      await expect(sut.execute(invalidRequest)).rejects.toThrow(
        'Description is required',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should throw error if description is only whitespace', async () => {
      // Arrange
      const invalidRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        description: '   ',
      });

      // Act & Assert
      await expect(sut.execute(invalidRequest)).rejects.toThrow(
        'Description is required',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should throw error when due date is before issue date', async () => {
      const invalidRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        issueDate: new Date('2025-01-20T15:00:00Z'),
        dueDate: new Date('2025-01-19T10:00:00Z'),
      });

      await expect(sut.execute(invalidRequest)).rejects.toThrow(
        'Due date cannot be before issue date',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should create entry when due date is the same day as issue date', async () => {
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([mockCategory], mockUser.id);
      const validRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        issueDate: new Date('2025-01-20T00:01:00Z'),
        dueDate: new Date('2025-01-20T23:59:00Z'),
      });

      const result = await sut.execute(validRequest);

      expect(result).toHaveProperty('id');
      expect(result.issueDate).toEqual(validRequest.issueDate);
      expect(result.dueDate).toEqual(validRequest.dueDate);
    });

    it('should create entry when due date is after issue date', async () => {
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([mockCategory], mockUser.id);
      const validRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        issueDate: new Date('2025-01-20T10:00:00Z'),
        dueDate: new Date('2025-01-21T10:00:00Z'),
      });

      const result = await sut.execute(validRequest);

      expect(result).toHaveProperty('id');
      expect(result.issueDate).toEqual(validRequest.issueDate);
      expect(result.dueDate).toEqual(validRequest.dueDate);
    });

    it('should throw error if userId is empty', async () => {
      // Arrange
      const invalidRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        userId: '',
      });

      // Act & Assert
      await expect(sut.execute(invalidRequest)).rejects.toThrow(
        'User ID is required',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should throw error if userId is null', async () => {
      // Arrange
      const invalidRequest = MockEntryFactory.createAddRequest({
        ...mockRequest,
        userId: null as any,
      });

      // Act & Assert
      await expect(sut.execute(invalidRequest)).rejects.toThrow(
        'User ID is required',
      );
      expect(entryRepositoryStub.getCount()).toBe(0);
    });

    it('should handle repository errors', async () => {
      // Arrange
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([mockCategory], mockUser.id);
      entryRepositoryStub.mockConnectionError();

      // Act & Assert
      await expect(sut.execute(mockRequest)).rejects.toThrow(
        'Database connection failed',
      );
    });

    it('should handle user repository errors', async () => {
      // Arrange
      userRepositoryStub.mockConnectionError();

      // Act & Assert
      await expect(sut.execute(mockRequest)).rejects.toThrow(
        'Database connection failed',
      );
    });

    it('should handle category repository errors', async () => {
      // Arrange
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.mockConnectionError();

      // Act & Assert
      await expect(sut.execute(mockRequest)).rejects.toThrow(
        'Database connection failed',
      );
    });

    it('should create multiple entries with different IDs', async () => {
      // Arrange
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([mockCategory], mockUser.id);

      const request1 = MockEntryFactory.createAddRequest({
        ...mockRequest,
        description: 'Entry 1',
      });
      const request2 = MockEntryFactory.createAddRequest({
        ...mockRequest,
        description: 'Entry 2',
      });

      // Act
      const result1 = await sut.execute(request1);
      const result2 = await sut.execute(request2);

      // Assert
      expect(result1.id).not.toBe(result2.id);
      expect(entryRepositoryStub.getCount()).toBe(4);
      expect(entryRepositoryStub.hasEntry(result1.id)).toBe(true);
      expect(entryRepositoryStub.hasEntry(result2.id)).toBe(true);
    });

    it('should create entry with correct timestamps', async () => {
      // Arrange
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([mockCategory], mockUser.id);
      const beforeExecution = new Date();

      // Act
      const result = await sut.execute(mockRequest);

      // Assert
      const afterExecution = new Date();
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
      expect(result.createdAt.getTime()).toBeGreaterThanOrEqual(
        beforeExecution.getTime(),
      );
      expect(result.createdAt.getTime()).toBeLessThanOrEqual(
        afterExecution.getTime(),
      );
    });

    it('creates one installment per count on consecutive statements', async () => {
      const expenseCategory = MockCategoryFactory.create({
        id: 'expense-category-id',
        name: 'Market',
        type: CategoryType.EXPENSE,
      });
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([expenseCategory], mockUser.id);

      const accountRepository = {
        findById: jest.fn().mockResolvedValue({
          id: 'acc-1',
          userId: mockUser.id,
          name: 'Nubank',
          type: AccountType.CREDIT_CARD,
          closingDay: 3,
          dueDay: 10,
        }),
      } as unknown as AccountRepository;

      const statements: Statement[] = [];
      const statementRepository = {
        findByAccountIdAndPeriodEnd: jest.fn(
          async (_accountId: string, periodEnd: Date) =>
            statements.find(
              item => item.periodEnd.getTime() === periodEnd.getTime(),
            ) ?? null,
        ),
        create: jest.fn(async data => {
          const created: Statement = {
            id: `stmt-${statements.length + 1}`,
            accountId: data.accountId,
            userId: data.userId,
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            dueDate: data.dueDate,
            status: StatementStatus.OPEN,
            paidAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          statements.push(created);
          return created;
        }),
      } as unknown as StatementRepository;

      sut = new DbAddEntryUseCase(
        entryRepositoryStub,
        userRepositoryStub,
        categoryRepositoryStub,
        undefined,
        accountRepository,
        statementRepository,
      );

      const result = await sut.execute({
        userId: mockUser.id,
        description: 'Notebook',
        amount: 100,
        categoryId: expenseCategory.id,
        issueDate: new Date(2026, 2, 2),
        dueDate: new Date(2026, 2, 2),
        accountId: 'acc-1',
        installmentCount: 3,
      });

      const created = await entryRepositoryStub.findByUserId(mockUser.id);
      expect(created).toHaveLength(3);
      expect(created.map(entry => entry.amount).sort((a, b) => a - b)).toEqual([
        33, 33, 34,
      ]);
      expect(new Set(created.map(entry => entry.installmentGroupId)).size).toBe(
        1,
      );
      expect(created.map(entry => entry.installmentNumber).sort()).toEqual([
        1, 2, 3,
      ]);
      expect(created.every(entry => entry.installmentCount === 3)).toBe(true);
      expect(new Set(created.map(entry => entry.statementId)).size).toBe(3);
      expect(result.installmentNumber).toBe(1);
      expect(result.amount).toBe(33);
    });

    it('starts the group on the invoice after the closing day', async () => {
      const expenseCategory = MockCategoryFactory.create({
        id: 'expense-category-id',
        name: 'Market',
        type: CategoryType.EXPENSE,
      });
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([expenseCategory], mockUser.id);

      const accountRepository = {
        findById: jest.fn().mockResolvedValue({
          id: 'acc-1',
          userId: mockUser.id,
          name: 'Nubank',
          type: AccountType.CREDIT_CARD,
          closingDay: 3,
          dueDay: 10,
        }),
      } as unknown as AccountRepository;

      const statements: Statement[] = [];
      const statementRepository = {
        findByAccountIdAndPeriodEnd: jest.fn(
          async (_accountId: string, periodEnd: Date) =>
            statements.find(
              item => item.periodEnd.getTime() === periodEnd.getTime(),
            ) ?? null,
        ),
        create: jest.fn(async data => {
          const created: Statement = {
            id: `stmt-${statements.length + 1}`,
            accountId: data.accountId,
            userId: data.userId,
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            dueDate: data.dueDate,
            status: StatementStatus.OPEN,
            paidAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          statements.push(created);
          return created;
        }),
      } as unknown as StatementRepository;

      sut = new DbAddEntryUseCase(
        entryRepositoryStub,
        userRepositoryStub,
        categoryRepositoryStub,
        undefined,
        accountRepository,
        statementRepository,
      );

      await sut.execute({
        userId: mockUser.id,
        description: 'Notebook',
        amount: 100,
        categoryId: expenseCategory.id,
        issueDate: new Date(2026, 2, 3),
        dueDate: new Date(2026, 2, 3),
        accountId: 'acc-1',
        installmentCount: 3,
      });

      expect(statements.map(statement => statement.periodEnd)).toEqual([
        new Date(2026, 3, 3, 12),
        new Date(2026, 4, 3, 12),
        new Date(2026, 5, 3, 12),
      ]);
    });

    it('keeps a purchase made the day before the closing day on the current invoice', async () => {
      const expenseCategory = MockCategoryFactory.create({
        id: 'expense-category-id',
        name: 'Market',
        type: CategoryType.EXPENSE,
      });
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([expenseCategory], mockUser.id);

      const accountRepository = {
        findById: jest.fn().mockResolvedValue({
          id: 'acc-1',
          userId: mockUser.id,
          name: 'Nubank',
          type: AccountType.CREDIT_CARD,
          closingDay: 3,
          dueDay: 10,
        }),
      } as unknown as AccountRepository;

      const statements: Statement[] = [];
      const statementRepository = {
        findByAccountIdAndPeriodEnd: jest.fn(
          async (_accountId: string, periodEnd: Date) =>
            statements.find(
              item => item.periodEnd.getTime() === periodEnd.getTime(),
            ) ?? null,
        ),
        create: jest.fn(async data => {
          const created: Statement = {
            id: `stmt-${statements.length + 1}`,
            accountId: data.accountId,
            userId: data.userId,
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            dueDate: data.dueDate,
            status: StatementStatus.OPEN,
            paidAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          statements.push(created);
          return created;
        }),
      } as unknown as StatementRepository;

      sut = new DbAddEntryUseCase(
        entryRepositoryStub,
        userRepositoryStub,
        categoryRepositoryStub,
        undefined,
        accountRepository,
        statementRepository,
      );

      await sut.execute({
        userId: mockUser.id,
        description: 'Notebook',
        amount: 100,
        categoryId: expenseCategory.id,
        issueDate: new Date(2026, 2, 2),
        dueDate: new Date(2026, 2, 2),
        accountId: 'acc-1',
        installmentCount: 3,
      });

      expect(statements.map(statement => statement.periodEnd)).toEqual([
        new Date(2026, 2, 3, 12),
        new Date(2026, 3, 3, 12),
        new Date(2026, 4, 3, 12),
      ]);
    });

    it('skips a paid cycle so installments land on distinct open statements', async () => {
      const expenseCategory = MockCategoryFactory.create({
        id: 'expense-category-id',
        name: 'Market',
        type: CategoryType.EXPENSE,
      });
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([expenseCategory], mockUser.id);
      const issueDate = new Date(2026, 2, 2);
      const firstCycle = calculateCreditCardCycle(issueDate, 3, 10);
      const statements: Statement[] = [
        {
          id: 'stmt-paid',
          accountId: 'acc-1',
          userId: mockUser.id,
          periodStart: firstCycle.periodStart,
          periodEnd: firstCycle.periodEnd,
          dueDate: firstCycle.dueDate,
          status: StatementStatus.PAID,
          paidAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      const accountRepository = {
        findById: jest.fn().mockResolvedValue({
          id: 'acc-1',
          userId: mockUser.id,
          name: 'Nubank',
          type: AccountType.CREDIT_CARD,
          closingDay: 3,
          dueDay: 10,
        }),
      } as unknown as AccountRepository;
      const statementRepository = {
        findByAccountIdAndPeriodEnd: jest.fn(
          async (_accountId: string, periodEnd: Date) =>
            statements.find(
              item => item.periodEnd.getTime() === periodEnd.getTime(),
            ) ?? null,
        ),
        create: jest.fn(async data => {
          const created: Statement = {
            id: `stmt-${statements.length + 1}`,
            accountId: data.accountId,
            userId: data.userId,
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            dueDate: data.dueDate,
            status: StatementStatus.OPEN,
            paidAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          statements.push(created);
          return created;
        }),
      } as unknown as StatementRepository;
      sut = new DbAddEntryUseCase(
        entryRepositoryStub,
        userRepositoryStub,
        categoryRepositoryStub,
        undefined,
        accountRepository,
        statementRepository,
      );

      await sut.execute({
        userId: mockUser.id,
        description: 'Notebook',
        amount: 100,
        categoryId: expenseCategory.id,
        issueDate,
        dueDate: issueDate,
        accountId: 'acc-1',
        installmentCount: 3,
      });

      const created = await entryRepositoryStub.findByUserId(mockUser.id);
      expect(new Set(created.map(entry => entry.statementId)).size).toBe(3);
      expect(created.some(entry => entry.statementId === 'stmt-paid')).toBe(
        false,
      );
    });

    it('leaves installment fields empty for a single card purchase', async () => {
      const expenseCategory = MockCategoryFactory.create({
        id: 'expense-category-id',
        name: 'Market',
        type: CategoryType.EXPENSE,
      });
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([expenseCategory], mockUser.id);
      const accountRepository = {
        findById: jest.fn().mockResolvedValue({
          id: 'acc-1',
          userId: mockUser.id,
          name: 'Nubank',
          type: AccountType.CREDIT_CARD,
          closingDay: 3,
          dueDay: 10,
        }),
      } as unknown as AccountRepository;
      const statementRepository = {
        findByAccountIdAndPeriodEnd: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'stmt-1',
          accountId: 'acc-1',
          userId: mockUser.id,
          periodStart: new Date(),
          periodEnd: new Date(),
          dueDate: new Date(2026, 2, 10, 12),
          status: StatementStatus.OPEN,
          paidAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      } as unknown as StatementRepository;
      sut = new DbAddEntryUseCase(
        entryRepositoryStub,
        userRepositoryStub,
        categoryRepositoryStub,
        undefined,
        accountRepository,
        statementRepository,
      );

      const result = await sut.execute({
        userId: mockUser.id,
        description: 'Market',
        amount: 50,
        categoryId: expenseCategory.id,
        issueDate: new Date(2026, 2, 2),
        dueDate: new Date(2026, 2, 2),
        accountId: 'acc-1',
      });

      expect(result.installmentGroupId).toBeNull();
      expect(result.installmentNumber).toBeNull();
      expect(result.installmentCount).toBeNull();
      expect(entryRepositoryStub.getCount()).toBe(1);
    });

    it('rejects installments without a credit card account', async () => {
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([mockCategory], mockUser.id);

      await expect(
        sut.execute({
          ...mockRequest,
          installmentCount: 3,
          accountId: null,
        }),
      ).rejects.toThrow('Installments require a credit card account');
    });

    it('rejects recurring credit card installments', async () => {
      const expenseCategory = MockCategoryFactory.create({
        id: 'expense-category-id',
        name: 'Market',
        type: CategoryType.EXPENSE,
      });
      userRepositoryStub.seed([mockUser]);
      categoryRepositoryStub.seed([expenseCategory], mockUser.id);
      sut = new DbAddEntryUseCase(
        entryRepositoryStub,
        userRepositoryStub,
        categoryRepositoryStub,
        undefined,
        {
          findById: jest.fn(),
        } as unknown as AccountRepository,
        {
          findByAccountIdAndPeriodEnd: jest.fn(),
          create: jest.fn(),
        } as unknown as StatementRepository,
      );

      await expect(
        sut.execute({
          userId: mockUser.id,
          description: 'Notebook',
          amount: 100,
          categoryId: expenseCategory.id,
          issueDate: new Date(2026, 2, 2),
          dueDate: new Date(2026, 2, 2),
          accountId: 'acc-1',
          recurrenceId: 'recurrence-1',
          installmentCount: 3,
        }),
      ).rejects.toThrow('Credit card purchases cannot be recurring');
    });
  });
});
