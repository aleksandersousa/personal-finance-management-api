import {
  ToggleStatementPaymentStatusRequest,
  ToggleStatementPaymentStatusResponse,
  ToggleStatementPaymentStatusUseCase,
} from '@domain/usecases/toggle-statement-payment-status.usecase';
import { StatementRepository } from '@/data/protocols/repositories/statement-repository';
import { UserRepository } from '@/data/protocols/repositories/user-repository';
import { StatementStatus } from '@domain/models/statement.model';

export class DbToggleStatementPaymentStatusUseCase
  implements ToggleStatementPaymentStatusUseCase
{
  constructor(
    private readonly statementRepository: StatementRepository,
    private readonly userRepository: UserRepository,
  ) {}

  async execute(
    request: ToggleStatementPaymentStatusRequest,
  ): Promise<ToggleStatementPaymentStatusResponse> {
    if (!request.userId) {
      throw new Error('User ID is required');
    }
    if (!request.statementId) {
      throw new Error('Statement ID is required');
    }

    const user = await this.userRepository.findById(request.userId);
    if (!user) {
      throw new Error('User not found');
    }

    const statement = await this.statementRepository.findByIdForUser(
      request.statementId,
      request.userId,
    );
    if (!statement || statement.entries.length === 0) {
      throw new Error('Statement not found');
    }

    const nextStatus = request.isPaid
      ? StatementStatus.PAID
      : StatementStatus.OPEN;
    const paidAt = request.isPaid ? new Date() : null;
    const updated = await this.statementRepository.updateStatus(
      request.statementId,
      nextStatus,
      paidAt,
    );

    return {
      statementId: updated.id,
      isPaid: updated.status === StatementStatus.PAID,
      paidAt: updated.paidAt,
    };
  }
}
