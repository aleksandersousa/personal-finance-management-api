import {
  GetStatementRequest,
  GetStatementUseCase,
} from '@domain/usecases/get-statement.usecase';
import { StatementDetails } from '@domain/models/statement.model';
import { StatementRepository } from '@/data/protocols/repositories/statement-repository';

export class DbGetStatementUseCase implements GetStatementUseCase {
  constructor(private readonly statementRepository: StatementRepository) {}

  async execute(request: GetStatementRequest): Promise<StatementDetails> {
    if (!request.id) {
      throw new Error('Statement ID is required');
    }
    if (!request.userId) {
      throw new Error('User ID is required');
    }

    const statement = await this.statementRepository.findByIdForUser(
      request.id,
      request.userId,
    );
    if (!statement || statement.entries.length === 0) {
      throw new Error('Statement not found');
    }
    return statement;
  }
}
