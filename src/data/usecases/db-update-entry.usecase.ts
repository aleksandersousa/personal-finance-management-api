import {
  UpdateEntryRequest,
  UpdateEntryUseCase,
} from '@domain/usecases/update-entry.usecase';
import { EntryModel } from '@domain/models/entry.model';
import { AccountType } from '@domain/models/account.model';
import { EntryRepository } from '../protocols/repositories/entry-repository';
import { UserRepository } from '../protocols/repositories/user-repository';
import { CategoryRepository } from '../protocols/repositories/category-repository';
import { AccountRepository } from '../protocols/repositories/account-repository';
import { StatementRepository } from '../protocols/repositories/statement-repository';
import { CreateNotificationUseCase } from '@domain/usecases/create-notification.usecase';
import { CancelNotificationUseCase } from '@domain/usecases/cancel-notification.usecase';
import { splitInstallmentAmounts } from '@domain/installment-amounts';
import {
  assignCreditCardStatement,
  deleteStatementIfEmpty,
} from '../services/assign-credit-card-statement';
import { createInstallmentGroup } from '../services/create-installment-group';

export class DbUpdateEntryUseCase implements UpdateEntryUseCase {
  constructor(
    private readonly entryRepository: EntryRepository,
    private readonly userRepository: UserRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly createNotificationUseCase?: CreateNotificationUseCase,
    private readonly cancelNotificationUseCase?: CancelNotificationUseCase,
    private readonly accountRepository?: AccountRepository,
    private readonly statementRepository?: StatementRepository,
  ) {}

  async execute(request: UpdateEntryRequest): Promise<EntryModel> {
    // Validate required fields
    if (!request.id) {
      throw new Error('Entry ID is required');
    }

    if (!request.userId) {
      throw new Error('User ID is required');
    }

    // Validate amount
    if (request.amount <= 0) {
      throw new Error('Amount must be greater than zero');
    }

    // Validate description
    if (!request.description || request.description.trim().length === 0) {
      throw new Error('Description is required');
    }

    const issueDate = new Date(request.issueDate);
    issueDate.setHours(0, 0, 0, 0);
    let dueDate = new Date(request.dueDate);
    const dueDateStart = new Date(request.dueDate);
    dueDateStart.setHours(0, 0, 0, 0);
    if (!request.accountId && dueDateStart.getTime() < issueDate.getTime()) {
      throw new Error('Due date cannot be before issue date');
    }

    // Verify user exists
    const user = await this.userRepository.findById(request.userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Verify entry exists
    const existingEntry = await this.entryRepository.findById(request.id);
    if (!existingEntry) {
      throw new Error('Entry not found');
    }

    // Verify ownership - user can only update their own entries
    if (existingEntry.userId !== request.userId) {
      throw new Error('You can only update your own entries');
    }

    // Verify category exists and belongs to user (if provided)
    let categoryType: 'INCOME' | 'EXPENSE' | null = null;
    if (request.categoryId) {
      const category = await this.categoryRepository.findById(
        request.categoryId,
      );
      if (!category) {
        throw new Error('Category not found');
      }
      categoryType = category.type;
      const linked = await this.categoryRepository.isUserLinkedToCategory(
        request.userId,
        request.categoryId,
      );
      if (!linked) {
        throw new Error('Category does not belong to the user');
      }
    }

    if (existingEntry.installmentGroupId) {
      const group = await this.entryRepository.findByInstallmentGroupId(
        existingEntry.installmentGroupId,
      );
      const total = group.reduce((sum, item) => sum + item.amount, 0);
      const currentCount = existingEntry.installmentCount ?? group.length;
      const nextCount = request.installmentCount ?? currentCount;
      const nextTotal =
        request.amount === existingEntry.amount ? total : request.amount;
      const structuralChange =
        nextTotal !== total || nextCount !== currentCount;

      if (structuralChange && group.some(item => item.isPaid)) {
        throw new Error(
          'Cannot change installment amount after a statement is paid',
        );
      }
      if (structuralChange && nextCount === 1) {
        const accountId = request.accountId ?? existingEntry.accountId;
        if (
          !accountId ||
          !this.accountRepository ||
          !this.statementRepository
        ) {
          throw new Error('Credit card accounts are not available');
        }
        const assigned = await assignCreditCardStatement(
          this.accountRepository,
          this.statementRepository,
          request.userId,
          accountId,
          issueDate,
        );
        for (const item of group) {
          const statementId = item.statementId;
          await this.entryRepository.delete(item.id);
          await deleteStatementIfEmpty(this.statementRepository, statementId);
        }
        return this.entryRepository.create({
          userId: request.userId,
          description: request.description.trim(),
          amount: nextTotal,
          issueDate: issueDate,
          dueDate: new Date(assigned.dueDate),
          recurrenceId: null,
          categoryId: request.categoryId,
          statementId: assigned.statementId,
          installmentGroupId: null,
          installmentNumber: null,
          installmentCount: null,
        });
      }

      if (structuralChange && nextCount !== group.length) {
        const accountId = request.accountId ?? existingEntry.accountId;
        if (
          !accountId ||
          !this.accountRepository ||
          !this.statementRepository
        ) {
          throw new Error('Credit card accounts are not available');
        }
        await this.ensureCardAccount(request.userId, accountId);
        for (const item of group) {
          const statementId = item.statementId;
          await this.entryRepository.delete(item.id);
          await deleteStatementIfEmpty(this.statementRepository, statementId);
        }
        return createInstallmentGroup({
          entryRepository: this.entryRepository,
          accountRepository: this.accountRepository,
          statementRepository: this.statementRepository,
          userId: request.userId,
          accountId,
          description: request.description,
          amount: nextTotal,
          categoryId: request.categoryId,
          issueDate: request.issueDate,
          installmentCount: nextCount,
        });
      }

      const amounts = structuralChange
        ? splitInstallmentAmounts(nextTotal, group.length)
        : group.map(item => item.amount);
      const ordered = [...group].sort(
        (left, right) =>
          (left.installmentNumber ?? 0) - (right.installmentNumber ?? 0),
      );
      let updatedCurrent: EntryModel | null = null;
      for (const [index, item] of ordered.entries()) {
        const updated = await this.entryRepository.update(item.id, {
          description: request.description.trim(),
          categoryId: request.categoryId,
          amount: amounts[index],
        });
        if (item.id === request.id) {
          updatedCurrent = updated;
        }
      }
      return updatedCurrent ?? existingEntry;
    }

    if (
      request.installmentCount !== undefined &&
      request.installmentCount !== null &&
      request.installmentCount > 1
    ) {
      if (
        !Number.isInteger(request.installmentCount) ||
        request.installmentCount > 36
      ) {
        throw new Error('Installment count must be between 1 and 36');
      }
      const accountId = request.accountId ?? existingEntry.accountId;
      if (!accountId || !this.accountRepository || !this.statementRepository) {
        throw new Error('Credit card accounts are not available');
      }
      if (categoryType !== 'EXPENSE') {
        throw new Error('Credit card purchases must be expenses');
      }
      if (existingEntry.isPaid) {
        throw new Error(
          'Cannot change installment amount after a statement is paid',
        );
      }
      await this.ensureCardAccount(request.userId, accountId);
      const previousStatementId = existingEntry.statementId ?? null;
      await this.entryRepository.delete(request.id);
      await deleteStatementIfEmpty(
        this.statementRepository,
        previousStatementId,
      );
      return createInstallmentGroup({
        entryRepository: this.entryRepository,
        accountRepository: this.accountRepository,
        statementRepository: this.statementRepository,
        userId: request.userId,
        accountId,
        description: request.description,
        amount: request.amount,
        categoryId: request.categoryId,
        issueDate: request.issueDate,
        installmentCount: request.installmentCount,
      });
    }

    const previousStatementId = existingEntry.statementId ?? null;
    let statementId: string | null = null;
    if (request.accountId) {
      if (!this.accountRepository || !this.statementRepository) {
        throw new Error('Credit card accounts are not available');
      }
      if (request.recurrenceId) {
        throw new Error('Credit card purchases cannot be recurring');
      }
      if (categoryType !== 'EXPENSE') {
        throw new Error('Credit card purchases must be expenses');
      }
      const assigned = await assignCreditCardStatement(
        this.accountRepository,
        this.statementRepository,
        request.userId,
        request.accountId,
        issueDate,
      );
      statementId = assigned.statementId;
      dueDate = new Date(assigned.dueDate);
    }

    const dateChanged = existingEntry.dueDate.getTime() !== dueDate.getTime();

    const updatedEntry = await this.entryRepository.update(request.id, {
      description: request.description.trim(),
      amount: request.amount,
      issueDate: request.issueDate,
      dueDate,
      recurrenceId: request.recurrenceId ?? null,
      categoryId: request.categoryId,
      statementId,
    });

    if (
      previousStatementId &&
      previousStatementId !== statementId &&
      this.statementRepository
    ) {
      await deleteStatementIfEmpty(
        this.statementRepository,
        previousStatementId,
      );
    }

    if (
      categoryType === 'EXPENSE' &&
      !statementId &&
      user.notificationEnabled !== false
    ) {
      // Cancel old notification if date changed
      if (dateChanged && this.cancelNotificationUseCase) {
        try {
          await this.cancelNotificationUseCase.execute({
            entryId: updatedEntry.id,
          });
        } catch (error) {
          console.error('Failed to cancel notification:', error);
        }
      }

      // Create new notification (if date changed or didn't exist before)
      if (dateChanged && this.createNotificationUseCase) {
        try {
          await this.createNotificationUseCase.execute({
            entryId: updatedEntry.id,
            userId: updatedEntry.userId,
            entry: updatedEntry,
            user,
          });
        } catch (error) {
          console.error('Failed to create notification:', error);
        }
      }
    }

    return updatedEntry;
  }

  private async ensureCardAccount(
    userId: string,
    accountId: string,
  ): Promise<void> {
    const account = await this.accountRepository!.findById(accountId);
    if (!account || account.userId !== userId) {
      throw new Error('Account not found');
    }
    if (account.type !== AccountType.CREDIT_CARD) {
      throw new Error('Account is not a credit card');
    }
  }
}
