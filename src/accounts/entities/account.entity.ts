export interface Account {
  id: string;
  accountNumber: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'CREDIT' | 'INVESTMENT';
  balance: any; // Prisma Decimal type
  currency: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  bankId: string;
}