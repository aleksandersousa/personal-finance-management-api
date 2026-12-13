import {
  AddEntryRequest,
  AddEntryUseCase,
} from '@domain/usecases/add-entry.usecase';
import { EntryModel } from '@domain/models/entry.model';
import { UserModel } from '@domain/models/user.model';
import { shiftDateToMonth } from '@domain/recurrence';
import { EntryRepository } from '../protocols/repositories/entry-repository';
import { UserRepository } from '../protocols/repositories/user-repository';
import { CategoryRepository } from '../protocols/repositories/category-repository';
import { AccountRepository } from '../protocols/repositories/account-repository';
import { StatementRepository } from '../protocols/repositories/statement-repository';
import { CreateNotificationUseCase } from '@domain/usecases/create-notification.usecase';
import { randomUUID } from 'node:crypto';
import { splitInstallmentAmounts } from '@domain/installment-amounts';
import { assignCreditCardStatement } from '../services/assign-credit-card-statement';

export class DbAddEntryUseCase implements AddEntryUseCase {
  constructor(
    private readonly entryRepository: EntryRepository,
    private readonly userRepository: UserRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly createNotificationUseCase?: CreateNotificationUseCase,
    private readonly accountRepository?: AccountRepository,
    private readonly statementRepository?: StatementRepository,
  ) {}

  async execute(request: AddEntryRequest): Promise<EntryModel> {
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

    // Validate user ID
    if (!request.userId) {
      throw new Error('User ID is required');
    }

    // Verify user exists
    const user = await this.userRepository.findById(request.userId);
    if (!user) {
      throw new Error('User not found');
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

    const installmentCount = request.installmentCount ?? 1;
    if (
      installmentCount !== 1 &&
      (!Number.isInteger(installmentCount) ||
        installmentCount < 1 ||
        installmentCount > 36)
    ) {
      throw new Error('Installment count must be between 1 and 36');
    }
    if (installmentCount > 1 && !request.accountId) {
      throw new Error('Installments require a credit card account');
    }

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

      if (installmentCount > 1) {
        const amounts = splitInstallmentAmounts(
          request.amount,
          installmentCount,
        );
        const groupId = randomUUID();
        let firstEntry: EntryModel | null = null;
        for (let index = 0; index < installmentCount; index++) {
          const purchaseDate = shiftDateToMonth(
            issueDate,
            issueDate.getFullYear(),
            issueDate.getMonth() + index,
          );
          const assigned = await assignCreditCardStatement(
            this.accountRepository,
            this.statementRepository,
            request.userId,
            request.accountId,
            purchaseDate,
          );
          const created = await this.entryRepository.create({
            userId: request.userId,
            description: request.description.trim(),
            amount: amounts[index],
            issueDate: request.issueDate,
            dueDate: new Date(assigned.dueDate),
            recurrenceId: null,
            categoryId: request.categoryId,
            statementId: assigned.statementId,
            installmentGroupId: groupId,
            installmentNumber: index + 1,
            installmentCount,
          });
          if (!firstEntry) {
            firstEntry = created;
          }
        }
        return firstEntry as EntryModel;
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

    const entry = await this.entryRepository.create({
      userId: request.userId,
      description: request.description.trim(),
      amount: request.amount,
      issueDate: request.issueDate,
      dueDate,
      recurrenceId: request.recurrenceId ?? null,
      categoryId: request.categoryId,
      statementId,
    });

    if (categoryType === 'EXPENSE' && !statementId) {
      await this.scheduleExpenseNotification(entry, user);
    }

    if (entry.recurrenceId) {
      await this.createCurrentMonthOccurrence(entry, categoryType, user);
    }

    return entry;
  }

  private async createCurrentMonthOccurrence(
    source: EntryModel,
    categoryType: 'INCOME' | 'EXPENSE' | null,
    user: UserModel,
  ): Promise<void> {
    if (!source.recurrenceId) {
      return;
    }

    const now = new Date();
    const sourceMonthStart = new Date(
      source.issueDate.getFullYear(),
      source.issueDate.getMonth(),
      1,
    );
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    if (sourceMonthStart.getTime() >= currentMonthStart.getTime()) {
      return;
    }

    const issueDate = shiftDateToMonth(
      source.issueDate,
      now.getFullYear(),
      now.getMonth(),
    );
    const dueDate = shiftDateToMonth(
      source.dueDate,
      now.getFullYear(),
      now.getMonth(),
    );

    const alreadyExists = await this.entryRepository.existsMonthlyMirroredEntry(
      {
        userId: source.userId,
        recurrenceId: source.recurrenceId,
        issueDate,
        amount: source.amount,
        description: source.description,
      },
    );
    if (alreadyExists) {
      return;
    }

    const mirrored = await this.entryRepository.create({
      userId: source.userId,
      description: source.description,
      amount: source.amount,
      issueDate,
      dueDate,
      recurrenceId: source.recurrenceId,
      categoryId: source.categoryId,
      statementId: null,
    });

    if (categoryType === 'EXPENSE') {
      await this.scheduleExpenseNotification(mirrored, user);
    }
  }

  private async scheduleExpenseNotification(
    entry: EntryModel,
    user: UserModel,
  ): Promise<void> {
    if (!this.createNotificationUseCase || user.notificationEnabled === false) {
      return;
    }

    try {
      await this.createNotificationUseCase.execute({
        entryId: entry.id,
        userId: entry.userId,
        entry,
        user,
      });
    } catch (error) {
      console.error('Failed to create notification for entry:', error);
    }
  }
}
