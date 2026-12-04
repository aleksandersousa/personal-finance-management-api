import { Account } from '@domain/models/account.model';

export interface AddAccountRequest {
  userId: string;
  name: string;
  closingDay: number;
  dueDay: number;
}

export interface AddAccountUseCase {
  execute(request: AddAccountRequest): Promise<Account>;
}
