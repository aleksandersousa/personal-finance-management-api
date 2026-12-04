export interface DeleteAccountRequest {
  id: string;
  userId: string;
}

export interface DeleteAccountResponse {
  deletedAt: Date;
}

export interface DeleteAccountUseCase {
  execute(request: DeleteAccountRequest): Promise<DeleteAccountResponse>;
}
