import { Account } from '@domain/models/account.model';

export interface ListAccountsRequest {
  userId: string;
}

export interface ListAccountsUseCase {
  execute(request: ListAccountsRequest): Promise<Account[]>;
}
