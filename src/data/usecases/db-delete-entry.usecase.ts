import {
  DeleteEntryRequest,
  DeleteEntryResponse,
  DeleteEntryUseCase,
} from '@domain/usecases/delete-entry.usecase';
import { EntryRepository } from '../protocols/repositories/entry-repository';
import { CancelNotificationUseCase } from '@domain/usecases/cancel-notification.usecase';
import { StatementRepository } from '../protocols/repositories/statement-repository';
import { deleteStatementIfEmpty } from '../services/assign-credit-card-statement';

export class DbDeleteEntryUseCase implements DeleteEntryUseCase {
  constructor(
    private readonly entryRepository: EntryRepository,
    private readonly cancelNotificationUseCase?: CancelNotificationUseCase,
    private readonly statementRepository?: StatementRepository,
  ) {}

  async execute(request: DeleteEntryRequest): Promise<DeleteEntryResponse> {
    // Validate input
    if (!request.entryId || request.entryId.trim().length === 0) {
      throw new Error('Entry ID is required');
    }

    if (!request.userId || request.userId.trim().length === 0) {
      throw new Error('User ID is required');
    }

    // Check if entry exists
    const entry = await this.entryRepository.findById(request.entryId);
    if (!entry) {
      throw new Error('Entry not found');
    }

    // Verify ownership
    if (entry.userId !== request.userId) {
      throw new Error('User does not own this entry');
    }

    // Cancel notification before deleting entry
    if (this.cancelNotificationUseCase) {
      try {
        await this.cancelNotificationUseCase.execute({
          entryId: request.entryId,
        });
      } catch (error) {
        // Log error but don't fail deletion if notification cancellation fails
        console.error('Failed to cancel notification:', error);
      }
    }

    // Perform soft delete
    const deletedAt = await this.entryRepository.softDelete(request.entryId);

    if (this.statementRepository) {
      await deleteStatementIfEmpty(this.statementRepository, entry.statementId);
    }

    return {
      deletedAt,
    };
  }
}
