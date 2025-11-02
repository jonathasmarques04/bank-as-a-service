export interface Transaction {
  id: string;
  amount: any; // Prisma Decimal type
  currency: string;
  description?: string;
  reference?: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'REFUNDED' | 'DISPUTED' | 'REFUND_REQUESTED' | 'REFUND_IN_PROGRESS';
  transactionType: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'PAYMENT' | 'REFUND' | 'PIX_PAYMENT' | 'BOLETO_PAYMENT' | 'CREDIT_CARD_PAYMENT' | 'DEBIT_CARD_PAYMENT';
  externalReference?: string; // ID da transação no provedor externo (Asaas)
  paymentMethod?: string; // PIX, BOLETO, CREDIT_CARD, etc.
  dueDate?: Date; // Data de vencimento para cobranças
  paymentDate?: Date; // Data efetiva do pagamento
  createdAt: Date;
  updatedAt: Date;
  processedAt?: Date;
  userId: string;
  fromAccountId?: string;
  toAccountId?: string;
}