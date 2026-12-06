export interface GetMonthlySummaryRequest {
  userId: string;
  year: number;
  month: number;
  includeCategories?: boolean;
}

export interface MonthlySummaryData {
  totalIncome: number;
  totalPendingIncome: number;
  totalExpenses: number;
  totalPaidExpenses: number;
  totalUnpaidExpenses: number;
  balance: number;
  fixedIncome: number;
  dynamicIncome: number;
  fixedExpenses: number;
  dynamicExpenses: number;
  fixedPaidExpenses: number;
  fixedUnpaidExpenses: number;
  dynamicPaidExpenses: number;
  dynamicUnpaidExpenses: number;
  entriesCount: {
    total: number;
    income: number;
    expenses: number;
  };
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  type: 'INCOME' | 'EXPENSE';
  total: number;
  count: number;
  unpaidAmount: number;
}

export interface PreviousMonthComparison {
  incomeChange: number;
  expenseChange: number;
  balanceChange: number;
  percentageChanges: {
    income: number;
    expense: number;
    balance: number;
  };
}

export interface CategoryBreakdownResult {
  items: CategoryBreakdownItem[];
  allItems: CategoryBreakdownItem[];
  incomeTotal: number;
  expenseTotal: number;
}

export interface AccumulatedSummaryData {
  totalIncome: number;
  totalPaidExpenses: number;
  previousMonthsUnpaidExpenses: number;
  realBalance: number;
}

export interface OpenExpenseSummaryItem {
  id: string;
  description: string;
  amount: number;
  dueDate: Date;
  categoryName: string | null;
  recurrenceId: string | null;
  kind?: 'entry' | 'statement';
}

export interface OpenExpensesSummary {
  currentMonth: OpenExpenseSummaryItem[];
  overdue: OpenExpenseSummaryItem[];
  paid?: OpenExpenseSummaryItem[];
}

export interface GetMonthlySummaryResponse {
  month: string;
  summary: MonthlySummaryData;
  accumulated: AccumulatedSummaryData;
  openExpenses: OpenExpensesSummary;
  categoryBreakdown?: CategoryBreakdownResult;
  comparisonWithPrevious: PreviousMonthComparison;
}

export interface GetMonthlySummaryUseCase {
  execute(
    request: GetMonthlySummaryRequest,
  ): Promise<GetMonthlySummaryResponse>;
}
