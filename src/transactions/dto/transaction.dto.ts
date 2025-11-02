export interface CreateTransactionDto {
  amount: number;
  currency?: string;
  description?: string;
  transactionType: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'PAYMENT' | 'REFUND' | 'PIX_PAYMENT' | 'BOLETO_PAYMENT' | 'CREDIT_CARD_PAYMENT' | 'DEBIT_CARD_PAYMENT';
  userId: string;
  fromAccountId?: string;
  toAccountId?: string;
  externalReference?: string;
  paymentMethod?: string;
  dueDate?: string;
}

export interface UpdateTransactionDto {
  status?: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'REFUNDED' | 'DISPUTED' | 'REFUND_REQUESTED' | 'REFUND_IN_PROGRESS';
  description?: string;
  paymentDate?: string;
}