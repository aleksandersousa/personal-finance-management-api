export interface ToggleStatementPaymentStatusRequest {
  userId: string;
  statementId: string;
  isPaid: boolean;
}

export interface ToggleStatementPaymentStatusResponse {
  statementId: string;
  isPaid: boolean;
  paidAt: Date | null;
}

export interface ToggleStatementPaymentStatusUseCase {
  execute(
    request: ToggleStatementPaymentStatusRequest,
  ): Promise<ToggleStatementPaymentStatusResponse>;
}
