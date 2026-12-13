export enum StatementStatus {
  OPEN = 'OPEN',
  PAID = 'PAID',
}

export interface Statement {
  id: string;
  accountId: string;
  accountName?: string;
  userId: string;
  periodStart: Date;
  periodEnd: Date;
  dueDate: Date;
  status: StatementStatus;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StatementCreateData {
  accountId: string;
  userId: string;
  periodStart: Date;
  periodEnd: Date;
  dueDate: Date;
}

export interface StatementPurchase {
  id: string;
  description: string;
  amount: number;
  issueDate: Date;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  installmentNumber?: number | null;
  installmentCount?: number | null;
  isPaid?: boolean;
}

export interface StatementDetails extends Statement {
  amount: number;
  entries: StatementPurchase[];
}
