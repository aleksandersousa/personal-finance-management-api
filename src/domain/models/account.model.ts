export enum AccountType {
  CREDIT_CARD = 'CREDIT_CARD',
}

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  closingDay: number;
  dueDay: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AccountCreateData {
  userId: string;
  name: string;
  closingDay: number;
  dueDay: number;
}

export interface AccountUpdateData {
  name?: string;
  closingDay?: number;
  dueDay?: number;
}
