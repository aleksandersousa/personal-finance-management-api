import { Account } from '@domain/models/account.model';

export interface UpdateAccountRequest {
  id: string;
  userId: string;
  name?: string;
  closingDay?: number;
  dueDay?: number;
}

export interface UpdateAccountUseCase {
  execute(request: UpdateAccountRequest): Promise<Account>;
}
