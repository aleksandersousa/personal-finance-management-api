import { DbUpdateEntryUseCase } from '@data/usecases';
import {
  EntryRepositoryStub,
  UserRepositoryStub,
  CategoryRepositoryStub,
} from '@test/data/mocks/repositories';
import {
  MockEntryFactory,
  MockUserFactory,
  MockCategoryFactory,
} from '@test/domain/mocks/models';

describe('DbUpdateEntryUseCase', () => {
  let useCase: DbUpdateEntryUseCase;
  let entryRepositoryStub: EntryRepositoryStub;
  let userRepositoryStub: UserRepositoryStub;
  let categoryRepositoryStub: CategoryRepositoryStub;

  beforeEach(() => {
    entryRepositoryStub = new EntryRepositoryStub();
    userRepositoryStub = new UserRepositoryStub();
    categoryRepositoryStub = new CategoryRepositoryStub();
    useCase = new DbUpdateEntryUseCase(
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
    it('should update entry with valid data', async () => {
      // Arrange
      const existingEntry = MockEntryFactory.create();
      const user = MockUserFactory.create({ id: existingEntry.userId });
      const category = MockCategoryFactory.create({
        id: 'category-456',
      });
      const updateRequest = MockEntryFactory.createUpdateRequest({
        id: existingEntry.id,
        userId: existingEntry.userId,
        categoryId: category.id,
      });

      entryRepositoryStub.seed([existingEntry]);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], existingEntry.userId);

      // Act
      const result = await useCase.execute(updateRequest);

      // Assert
      expect(result).toHaveProperty('id', existingEntry.id);
      expect(result.description).toBe(updateRequest.description);
      expect(result.amount).toBe(updateRequest.amount);
      expect(result.categoryId).toBe(updateRequest.categoryId);
      expect(result.userId).toBe(updateRequest.userId);
    });

    it('should throw error when entry ID is missing', async () => {
      // Arrange
      const updateRequest = MockEntryFactory.createUpdateRequest({ id: '' });

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'Entry ID is required',
      );
    });

    it('should throw error when user ID is missing', async () => {
      // Arrange
      const updateRequest = MockEntryFactory.createUpdateRequest({
        userId: '',
      });

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'User ID is required',
      );
    });

    it('should throw error when amount is zero or negative', async () => {
      // Arrange
      const updateRequest = MockEntryFactory.createUpdateRequest({ amount: 0 });

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'Amount must be greater than zero',
      );
    });

    it('should throw error when description is empty', async () => {
      // Arrange
      const updateRequest = MockEntryFactory.createUpdateRequest({
        description: '',
      });

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'Description is required',
      );
    });

    it('should throw error when due date is before issue date', async () => {
      const updateRequest = MockEntryFactory.createUpdateRequest({
        issueDate: new Date('2025-01-20T15:00:00Z'),
        dueDate: new Date('2025-01-19T10:00:00Z'),
      });

      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'Due date cannot be before issue date',
      );
    });

    it('should throw error when user does not exist', async () => {
      // Arrange
      const updateRequest = MockEntryFactory.createUpdateRequest();

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'User not found',
      );
    });

    it('should throw error when entry does not exist', async () => {
      // Arrange
      const user = MockUserFactory.create();
      const updateRequest = MockEntryFactory.createUpdateRequest({
        userId: user.id,
      });

      userRepositoryStub.seed([user]);

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'Entry not found',
      );
    });

    it('should throw error when user tries to update entry of another user', async () => {
      // Arrange
      const existingEntry = MockEntryFactory.create({ userId: 'owner-user' });
      const requestingUser = MockUserFactory.create({ id: 'different-user' });
      const updateRequest = MockEntryFactory.createUpdateRequest({
        id: existingEntry.id,
        userId: requestingUser.id,
      });

      entryRepositoryStub.seed([existingEntry]);
      userRepositoryStub.seed([requestingUser]);

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'You can only update your own entries',
      );
    });

    it('should throw error when category does not exist', async () => {
      // Arrange
      const existingEntry = MockEntryFactory.create();
      const user = MockUserFactory.create({ id: existingEntry.userId });
      const updateRequest = MockEntryFactory.createUpdateRequest({
        id: existingEntry.id,
        userId: existingEntry.userId,
        categoryId: 'non-existent-category',
      });

      entryRepositoryStub.seed([existingEntry]);
      userRepositoryStub.seed([user]);

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'Category not found',
      );
    });

    it('should throw error when category belongs to different user', async () => {
      // Arrange
      const existingEntry = MockEntryFactory.create({ userId: 'user-123' });
      const user = MockUserFactory.create({ id: existingEntry.userId });
      const category = MockCategoryFactory.create({
        id: 'category-456',
      });
      const updateRequest = MockEntryFactory.createUpdateRequest({
        id: existingEntry.id,
        userId: existingEntry.userId,
        categoryId: category.id,
      });

      entryRepositoryStub.seed([existingEntry]);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], 'different-user');

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'Category does not belong to the user',
      );
    });

    it('should update entry with provided category', async () => {
      // Arrange
      const existingEntry = MockEntryFactory.create();
      const user = MockUserFactory.create({ id: existingEntry.userId });
      const category = MockCategoryFactory.create({
        id: existingEntry.categoryId!,
      });
      const updateRequest = MockEntryFactory.createUpdateRequest({
        id: existingEntry.id,
        userId: existingEntry.userId,
        categoryId: existingEntry.categoryId,
      });

      entryRepositoryStub.seed([existingEntry]);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], existingEntry.userId);

      // Act
      const result = await useCase.execute(updateRequest);

      // Assert
      expect(result).toHaveProperty('id', existingEntry.id);
      expect(result.categoryId).toBe(existingEntry.categoryId);
    });

    it('should update entry when due date is the same day as issue date', async () => {
      const existingEntry = MockEntryFactory.create();
      const user = MockUserFactory.create({ id: existingEntry.userId });
      const category = MockCategoryFactory.create({
        id: existingEntry.categoryId!,
      });
      const updateRequest = MockEntryFactory.createUpdateRequest({
        id: existingEntry.id,
        userId: existingEntry.userId,
        categoryId: existingEntry.categoryId,
        issueDate: new Date('2025-01-20T01:00:00Z'),
        dueDate: new Date('2025-01-20T22:30:00Z'),
      });

      entryRepositoryStub.seed([existingEntry]);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], existingEntry.userId);

      const result = await useCase.execute(updateRequest);

      expect(result.id).toBe(existingEntry.id);
      expect(result.issueDate).toEqual(updateRequest.issueDate);
      expect(result.dueDate).toEqual(updateRequest.dueDate);
    });

    it('should update entry when due date is after issue date', async () => {
      const existingEntry = MockEntryFactory.create();
      const user = MockUserFactory.create({ id: existingEntry.userId });
      const category = MockCategoryFactory.create({
        id: existingEntry.categoryId!,
      });
      const updateRequest = MockEntryFactory.createUpdateRequest({
        id: existingEntry.id,
        userId: existingEntry.userId,
        categoryId: existingEntry.categoryId,
        issueDate: new Date('2025-01-20T10:00:00Z'),
        dueDate: new Date('2025-01-21T10:00:00Z'),
      });

      entryRepositoryStub.seed([existingEntry]);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], existingEntry.userId);

      const result = await useCase.execute(updateRequest);

      expect(result.id).toBe(existingEntry.id);
      expect(result.issueDate).toEqual(updateRequest.issueDate);
      expect(result.dueDate).toEqual(updateRequest.dueDate);
    });

    it('should handle repository errors', async () => {
      // Arrange
      const existingEntry = MockEntryFactory.create();
      const user = MockUserFactory.create({ id: existingEntry.userId });
      const updateRequest = MockEntryFactory.createUpdateRequest({
        id: existingEntry.id,
        userId: existingEntry.userId,
      });

      entryRepositoryStub.seed([existingEntry]);
      userRepositoryStub.seed([user]);
      entryRepositoryStub.mockFailure(new Error('Database connection failed'));

      // Act & Assert
      await expect(useCase.execute(updateRequest)).rejects.toThrow(
        'Database connection failed',
      );
    });

    it('copies description to every installment in the group', async () => {
      const user = MockUserFactory.create({ id: 'user-123' });
      const category = MockCategoryFactory.create({ id: 'category-123' });
      const groupId = 'group-1';
      const first = MockEntryFactory.create({
        id: 'inst-1',
        userId: user.id,
        amount: 33,
        installmentGroupId: groupId,
        installmentNumber: 1,
        installmentCount: 3,
        isPaid: false,
        categoryId: category.id,
      });
      const second = MockEntryFactory.create({
        id: 'inst-2',
        userId: user.id,
        amount: 33,
        installmentGroupId: groupId,
        installmentNumber: 2,
        installmentCount: 3,
        isPaid: false,
        categoryId: category.id,
      });
      const third = MockEntryFactory.create({
        id: 'inst-3',
        userId: user.id,
        amount: 34,
        installmentGroupId: groupId,
        installmentNumber: 3,
        installmentCount: 3,
        isPaid: false,
        categoryId: category.id,
      });
      entryRepositoryStub.seed([first, second, third]);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], user.id);

      await useCase.execute(
        MockEntryFactory.createUpdateRequest({
          id: first.id,
          userId: user.id,
          categoryId: category.id,
          description: 'Notebook atualizado',
          amount: 100,
          installmentCount: 3,
        }),
      );

      const group = await entryRepositoryStub.findByInstallmentGroupId(groupId);
      expect(
        group.every(entry => entry.description === 'Notebook atualizado'),
      ).toBe(true);
    });

    it('rejects changing installment totals after a statement is paid', async () => {
      const user = MockUserFactory.create({ id: 'user-123' });
      const category = MockCategoryFactory.create({ id: 'category-123' });
      const groupId = 'group-1';
      const first = MockEntryFactory.create({
        id: 'inst-1',
        userId: user.id,
        amount: 33,
        installmentGroupId: groupId,
        installmentNumber: 1,
        installmentCount: 3,
        isPaid: true,
        categoryId: category.id,
      });
      const second = MockEntryFactory.create({
        id: 'inst-2',
        userId: user.id,
        amount: 67,
        installmentGroupId: groupId,
        installmentNumber: 2,
        installmentCount: 3,
        isPaid: false,
        categoryId: category.id,
      });
      entryRepositoryStub.seed([first, second]);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], user.id);

      await expect(
        useCase.execute(
          MockEntryFactory.createUpdateRequest({
            id: first.id,
            userId: user.id,
            categoryId: category.id,
            amount: 200,
            installmentCount: 3,
          }),
        ),
      ).rejects.toThrow(
        'Cannot change installment amount after a statement is paid',
      );
    });

    it('does not resplit when the request amount is this parcela', async () => {
      const user = MockUserFactory.create({ id: 'user-123' });
      const category = MockCategoryFactory.create({ id: 'category-123' });
      const groupId = 'group-1';
      const first = MockEntryFactory.create({
        id: 'inst-1',
        userId: user.id,
        amount: 33,
        installmentGroupId: groupId,
        installmentNumber: 1,
        installmentCount: 3,
        isPaid: false,
        categoryId: category.id,
      });
      const second = MockEntryFactory.create({
        id: 'inst-2',
        userId: user.id,
        amount: 33,
        installmentGroupId: groupId,
        installmentNumber: 2,
        installmentCount: 3,
        isPaid: false,
        categoryId: category.id,
      });
      const third = MockEntryFactory.create({
        id: 'inst-3',
        userId: user.id,
        amount: 34,
        installmentGroupId: groupId,
        installmentNumber: 3,
        installmentCount: 3,
        isPaid: false,
        categoryId: category.id,
      });
      entryRepositoryStub.seed([first, second, third]);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], user.id);

      await useCase.execute(
        MockEntryFactory.createUpdateRequest({
          id: first.id,
          userId: user.id,
          categoryId: category.id,
          description: 'Notebook',
          amount: 33,
          installmentCount: 3,
        }),
      );

      const group = await entryRepositoryStub.findByInstallmentGroupId(groupId);
      expect(group.map(entry => entry.amount).sort((a, b) => a - b)).toEqual([
        33, 33, 34,
      ]);
    });
  });

  describe('credit card installment count changes', () => {
    const buildCardUseCase = (
      entries: ReturnType<typeof MockEntryFactory.create>[],
      user: ReturnType<typeof MockUserFactory.create>,
      category: ReturnType<typeof MockCategoryFactory.create>,
      options: {
        accountMissing?: boolean;
        accountUserId?: string;
        emptyStatements?: string[];
        deletedStatements?: string[];
      } = {},
    ) => {
      entryRepositoryStub.seed(entries);
      userRepositoryStub.seed([user]);
      categoryRepositoryStub.seed([category], user.id);

      const statements: Array<{
        id: string;
        periodEnd: Date;
        dueDate: Date;
        status: string;
      }> = [];
      const accountRepository = {
        findById: jest.fn().mockResolvedValue(
          options.accountMissing
            ? null
            : {
                id: 'acc-1',
                userId: options.accountUserId ?? user.id,
                name: 'Nubank',
                type: 'CREDIT_CARD',
                closingDay: 3,
                dueDay: 10,
              },
        ),
      };
      const statementRepository = {
        findByAccountIdAndPeriodEnd: jest.fn(
          async (_accountId: string, periodEnd: Date) =>
            statements.find(
              item => item.periodEnd.getTime() === periodEnd.getTime(),
            ) ?? null,
        ),
        create: jest.fn(async (data: any) => {
          const created = {
            id: `stmt-${statements.length + 1}`,
            accountId: data.accountId,
            userId: data.userId,
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            dueDate: data.dueDate,
            status: 'OPEN',
            paidAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          statements.push(created);
          return created;
        }),
        countEntries: jest.fn(async (statementId: string) =>
          (options.emptyStatements ?? []).includes(statementId) ? 0 : 1,
        ),
        delete: jest.fn(async (statementId: string) => {
          options.deletedStatements?.push(statementId);
        }),
      };

      return new DbUpdateEntryUseCase(
        entryRepositoryStub,
        userRepositoryStub,
        categoryRepositoryStub,
        undefined,
        undefined,
        accountRepository as any,
        statementRepository as any,
      );
    };

    const expenseCategory = () =>
      MockCategoryFactory.create({
        id: 'category-123',
        type: 'EXPENSE' as any,
      });

    const user = () => MockUserFactory.create({ id: 'user-123' });

    it('converts an à vista card purchase into a group when the count grows', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            amount: 10000,
            installmentGroupId: null,
            installmentNumber: null,
            installmentCount: null,
            statementId: 'stmt-old',
            issueDate: new Date(2026, 11, 1, 12),
          }),
        ],
        currentUser,
        category,
      );

      const result = await cardUseCase.execute(
        MockEntryFactory.createUpdateRequest({
          id: 'entry-1',
          userId: currentUser.id,
          categoryId: category.id,
          description: 'Notebook',
          amount: 10000,
          issueDate: new Date(2026, 11, 1, 12),
          dueDate: new Date(2026, 11, 10, 12),
          recurrenceId: null,
          accountId: 'acc-1',
          installmentCount: 3,
        }),
      );

      const entries = await entryRepositoryStub.findByUserId(currentUser.id);
      expect(entries).toHaveLength(3);
      expect(entries.map(entry => entry.installmentNumber)).toEqual([1, 2, 3]);
      expect(entries.every(entry => entry.installmentCount === 3)).toBe(true);
      expect(new Set(entries.map(entry => entry.installmentGroupId)).size).toBe(
        1,
      );
      expect(
        entries.map(entry => entry.amount).sort((left, right) => left - right),
      ).toEqual([3333, 3333, 3334]);
      expect(new Set(entries.map(entry => entry.statementId)).size).toBe(3);
      expect(entryRepositoryStub.hasEntry('entry-1')).toBe(false);
      expect(result.installmentNumber).toBe(1);
    });

    it('rejects growing a paid à vista purchase into a group', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            amount: 10000,
            installmentGroupId: null,
            installmentCount: null,
            isPaid: true,
            statementId: 'stmt-old',
            issueDate: new Date(2026, 11, 1, 12),
          }),
        ],
        currentUser,
        category,
      );

      await expect(
        cardUseCase.execute(
          MockEntryFactory.createUpdateRequest({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            description: 'Notebook',
            amount: 10000,
            issueDate: new Date(2026, 11, 1, 12),
            dueDate: new Date(2026, 11, 10, 12),
            recurrenceId: null,
            accountId: 'acc-1',
            installmentCount: 3,
          }),
        ),
      ).rejects.toThrow(
        'Cannot change installment amount after a statement is paid',
      );
      expect(entryRepositoryStub.getCount()).toBe(1);
    });

    it('leaves an à vista purchase untouched when the count stays 1', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            amount: 10000,
            installmentGroupId: null,
            installmentCount: null,
            statementId: 'stmt-old',
            issueDate: new Date(2026, 11, 1, 12),
          }),
        ],
        currentUser,
        category,
      );

      const result = await cardUseCase.execute(
        MockEntryFactory.createUpdateRequest({
          id: 'entry-1',
          userId: currentUser.id,
          categoryId: category.id,
          description: 'Notebook',
          amount: 10000,
          issueDate: new Date(2026, 11, 1, 12),
          dueDate: new Date(2026, 11, 10, 12),
          recurrenceId: null,
          accountId: 'acc-1',
          installmentCount: 1,
        }),
      );

      expect(entryRepositoryStub.getCount()).toBe(1);
      expect(result.installmentGroupId).toBeNull();
      expect(result.installmentCount).toBeNull();
    });

    it('keeps the entry when the card belongs to another user', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            amount: 10000,
            installmentGroupId: null,
            installmentCount: null,
            statementId: 'stmt-old',
            issueDate: new Date(2026, 11, 1, 12),
          }),
        ],
        currentUser,
        category,
        { accountUserId: 'other-user' },
      );

      const request = MockEntryFactory.createUpdateRequest({
        id: 'entry-1',
        userId: currentUser.id,
        categoryId: category.id,
        description: 'Notebook',
        amount: 10000,
        issueDate: new Date(2026, 11, 1, 12),
        dueDate: new Date(2026, 11, 10, 12),
        recurrenceId: null,
        accountId: 'acc-1',
        installmentCount: 3,
      });

      await expect(cardUseCase.execute(request)).rejects.toThrow(
        'Account not found',
      );
      expect(entryRepositoryStub.hasEntry('entry-1')).toBe(true);
      expect(entryRepositoryStub.getCount()).toBe(1);
    });

    it('keeps every installment when the card was deleted before the update', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const groupId = 'group-1';
      const base = {
        userId: currentUser.id,
        categoryId: category.id,
        installmentGroupId: groupId,
        installmentCount: 3,
        isPaid: false,
        issueDate: new Date(2026, 11, 1, 12),
        statementId: 'stmt-old',
      };
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            ...base,
            id: 'inst-1',
            installmentNumber: 1,
            amount: 3333,
          }),
          MockEntryFactory.create({
            ...base,
            id: 'inst-2',
            installmentNumber: 2,
            amount: 3333,
          }),
          MockEntryFactory.create({
            ...base,
            id: 'inst-3',
            installmentNumber: 3,
            amount: 3334,
          }),
        ],
        currentUser,
        category,
        { accountMissing: true },
      );

      const request = MockEntryFactory.createUpdateRequest({
        id: 'inst-1',
        userId: currentUser.id,
        categoryId: category.id,
        description: 'Notebook',
        amount: 3333,
        issueDate: new Date(2026, 11, 1, 12),
        dueDate: new Date(2026, 11, 10, 12),
        recurrenceId: null,
        accountId: 'acc-1',
        installmentCount: 1,
      });

      await expect(cardUseCase.execute(request)).rejects.toThrow(
        'Account not found',
      );
      expect(entryRepositoryStub.getCount()).toBe(3);
    });

    it('removes the old statement when it is left with no entries', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const deletedStatements: string[] = [];
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            amount: 10000,
            installmentGroupId: null,
            installmentCount: null,
            statementId: 'stmt-old',
            issueDate: new Date(2026, 11, 1, 12),
          }),
        ],
        currentUser,
        category,
        { emptyStatements: ['stmt-old'], deletedStatements },
      );

      await cardUseCase.execute(
        MockEntryFactory.createUpdateRequest({
          id: 'entry-1',
          userId: currentUser.id,
          categoryId: category.id,
          description: 'Notebook',
          amount: 10000,
          issueDate: new Date(2026, 11, 1, 12),
          dueDate: new Date(2026, 11, 10, 12),
          recurrenceId: null,
          accountId: 'acc-1',
          installmentCount: 3,
        }),
      );

      expect(entryRepositoryStub.hasEntry('entry-1')).toBe(false);
      expect(deletedStatements).toEqual(['stmt-old']);
    });

    it('resplits an existing group when the count grows to 5', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const groupId = 'group-1';
      const base = {
        userId: currentUser.id,
        categoryId: category.id,
        installmentGroupId: groupId,
        installmentCount: 3,
        isPaid: false,
        issueDate: new Date(2026, 11, 1, 12),
        statementId: 'stmt-old',
      };
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            ...base,
            id: 'inst-1',
            installmentNumber: 1,
            amount: 3333,
          }),
          MockEntryFactory.create({
            ...base,
            id: 'inst-2',
            installmentNumber: 2,
            amount: 3333,
          }),
          MockEntryFactory.create({
            ...base,
            id: 'inst-3',
            installmentNumber: 3,
            amount: 3334,
          }),
        ],
        currentUser,
        category,
      );

      await cardUseCase.execute(
        MockEntryFactory.createUpdateRequest({
          id: 'inst-1',
          userId: currentUser.id,
          categoryId: category.id,
          description: 'Notebook',
          amount: 3333,
          issueDate: new Date(2026, 11, 1, 12),
          dueDate: new Date(2026, 11, 10, 12),
          recurrenceId: null,
          accountId: 'acc-1',
          installmentCount: 5,
        }),
      );

      const entries = await entryRepositoryStub.findByUserId(currentUser.id);
      expect(entries).toHaveLength(5);
      expect(entries.map(entry => entry.installmentNumber)).toEqual([
        1, 2, 3, 4, 5,
      ]);
      expect(new Set(entries.map(entry => entry.installmentGroupId)).size).toBe(
        1,
      );
      expect(entries[0].installmentGroupId).not.toBe(groupId);
      expect(entries.map(entry => entry.amount)).toEqual([
        2000, 2000, 2000, 2000, 2000,
      ]);
      expect(entryRepositoryStub.hasEntry('inst-1')).toBe(false);
      expect(entryRepositoryStub.hasEntry('inst-2')).toBe(false);
      expect(entryRepositoryStub.hasEntry('inst-3')).toBe(false);
    });

    it('falls back to the entry account when the request omits it', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            amount: 10000,
            installmentGroupId: null,
            installmentCount: null,
            statementId: 'stmt-old',
            accountId: 'acc-1',
            issueDate: new Date(2026, 11, 1, 12),
          }),
        ],
        currentUser,
        category,
      );

      const result = await cardUseCase.execute(
        MockEntryFactory.createUpdateRequest({
          id: 'entry-1',
          userId: currentUser.id,
          categoryId: category.id,
          description: 'Notebook',
          amount: 10000,
          issueDate: new Date(2026, 11, 1, 12),
          dueDate: new Date(2026, 11, 10, 12),
          recurrenceId: null,
          accountId: null,
          installmentCount: 3,
        }),
      );

      expect(result.installmentNumber).toBe(1);
      expect(entryRepositoryStub.getCount()).toBe(3);
    });

    it('rejects an installment count outside 1..36', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            amount: 10000,
            installmentGroupId: null,
            installmentCount: null,
            statementId: 'stmt-old',
            issueDate: new Date(2026, 11, 1, 12),
          }),
        ],
        currentUser,
        category,
      );

      await expect(
        cardUseCase.execute(
          MockEntryFactory.createUpdateRequest({
            id: 'entry-1',
            userId: currentUser.id,
            categoryId: category.id,
            description: 'Notebook',
            amount: 10000,
            issueDate: new Date(2026, 11, 1, 12),
            dueDate: new Date(2026, 11, 10, 12),
            recurrenceId: null,
            accountId: 'acc-1',
            installmentCount: 40,
          }),
        ),
      ).rejects.toThrow('Installment count must be between 1 and 36');
      expect(entryRepositoryStub.getCount()).toBe(1);
    });

    it('collapses a group into a single entry when the count reaches 1', async () => {
      const category = expenseCategory();
      const currentUser = user();
      const groupId = 'group-1';
      const deletedStatements: string[] = [];
      const base = {
        userId: currentUser.id,
        categoryId: category.id,
        installmentGroupId: groupId,
        installmentCount: 3,
        isPaid: false,
        issueDate: new Date(2026, 11, 1, 12),
      };
      const cardUseCase = buildCardUseCase(
        [
          MockEntryFactory.create({
            ...base,
            id: 'inst-1',
            installmentNumber: 1,
            amount: 3333,
            statementId: 's1',
          }),
          MockEntryFactory.create({
            ...base,
            id: 'inst-2',
            installmentNumber: 2,
            amount: 3333,
            statementId: 's2',
          }),
          MockEntryFactory.create({
            ...base,
            id: 'inst-3',
            installmentNumber: 3,
            amount: 3334,
            statementId: 's3',
          }),
        ],
        currentUser,
        category,
        { emptyStatements: ['s1', 's2', 's3'], deletedStatements },
      );

      const result = await cardUseCase.execute(
        MockEntryFactory.createUpdateRequest({
          id: 'inst-1',
          userId: currentUser.id,
          categoryId: category.id,
          description: 'Notebook',
          amount: 3333,
          issueDate: new Date(2026, 11, 1, 12),
          dueDate: new Date(2026, 11, 10, 12),
          recurrenceId: null,
          accountId: 'acc-1',
          installmentCount: 1,
        }),
      );

      const entries = await entryRepositoryStub.findByUserId(currentUser.id);
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({
        amount: 10000,
        installmentGroupId: null,
        installmentNumber: null,
        installmentCount: null,
      });
      expect(entries[0].statementId).toBe('stmt-1');
      expect(deletedStatements.sort()).toEqual(['s1', 's2', 's3']);
      expect(result.installmentCount).toBeNull();
    });
  });
});
