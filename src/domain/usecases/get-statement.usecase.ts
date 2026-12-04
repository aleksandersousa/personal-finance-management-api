import { StatementDetails } from '@domain/models/statement.model';

export interface GetStatementRequest {
  id: string;
  userId: string;
}

export interface GetStatementUseCase {
  execute(request: GetStatementRequest): Promise<StatementDetails>;
}
