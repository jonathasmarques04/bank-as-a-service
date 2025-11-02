export interface CreateAccountDto {
  accountNumber: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'CREDIT' | 'INVESTMENT';
  balance?: number;
  currency?: string;
  userId: string;
  bankId: string;
}

export interface UpdateAccountDto {
  balance?: number;
  isActive?: boolean;
}