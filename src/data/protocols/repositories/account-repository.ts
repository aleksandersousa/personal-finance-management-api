import {
  Account,
  AccountCreateData,
  AccountUpdateData,
} from '@domain/models/account.model';

export interface AccountRepository {
  create(data: AccountCreateData): Promise<Account>;
  findById(id: string): Promise<Account | null>;
  findByUserId(userId: string): Promise<Account[]>;
  findByUserIdAndName(userId: string, name: string): Promise<Account | null>;
  update(id: string, data: AccountUpdateData): Promise<Account>;
  delete(id: string): Promise<void>;
  hasPurchases(accountId: string): Promise<boolean>;
}
