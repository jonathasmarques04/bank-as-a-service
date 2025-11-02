import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';
import { CreateTransactionDto, UpdateTransactionDto } from './dto/transaction.dto';
import { Transaction } from './entities/transaction.entity';

@Injectable()
export class TransactionsService {
  constructor(private prisma: PrismaService) {}

  async create(createTransactionDto: CreateTransactionDto): Promise<Transaction> {
    // Generate unique reference
    const reference = `TXN${Date.now()}${Math.random().toString(36).substr(2, 9)}`;

    const transaction = await this.prisma.transaction.create({
      data: {
        ...createTransactionDto,
        reference,
      },
    });

    // Process the transaction based on type
    await this.processTransaction(transaction.id);

    return transaction;
  }

  async findAll(): Promise<Transaction[]> {
    return this.prisma.transaction.findMany({
      include: {
        user: true,
        fromAccount: {
          include: { bank: true },
        },
        toAccount: {
          include: { bank: true },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string): Promise<Transaction | null> {
    return this.prisma.transaction.findUnique({
      where: { id },
      include: {
        user: true,
        fromAccount: {
          include: { bank: true, user: true },
        },
        toAccount: {
          include: { bank: true, user: true },
        },
      },
    });
  }

  async findByUser(userId: string): Promise<Transaction[]> {
    return this.prisma.transaction.findMany({
      where: { userId },
      include: {
        fromAccount: { include: { bank: true } },
        toAccount: { include: { bank: true } },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findByAccount(accountId: string): Promise<Transaction[]> {
    return this.prisma.transaction.findMany({
      where: {
        OR: [
          { fromAccountId: accountId },
          { toAccountId: accountId },
        ],
      },
      include: {
        user: true,
        fromAccount: { include: { bank: true } },
        toAccount: { include: { bank: true } },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async update(id: string, updateTransactionDto: UpdateTransactionDto): Promise<Transaction> {
    return this.prisma.transaction.update({
      where: { id },
      data: updateTransactionDto,
    });
  }

  async processTransaction(id: string): Promise<Transaction> {
    const transaction = await this.findOne(id);
    if (!transaction) {
      throw new BadRequestException('Transaction not found');
    }

    if (transaction.status !== 'PENDING') {
      throw new BadRequestException('Transaction already processed');
    }

    try {
      // Process different transaction types
      switch (transaction.transactionType) {
        case 'DEPOSIT':
          await this.processDeposit(transaction);
          break;
        case 'WITHDRAWAL':
          await this.processWithdrawal(transaction);
          break;
        case 'TRANSFER':
          await this.processTransfer(transaction);
          break;
        default:
          throw new BadRequestException('Unsupported transaction type');
      }

      // Update transaction status
      return this.prisma.transaction.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          processedAt: new Date(),
        },
      });
    } catch (error) {
      // Mark transaction as failed
      await this.prisma.transaction.update({
        where: { id },
        data: {
          status: 'FAILED',
        },
      });
      throw error;
    }
  }

  private async processDeposit(transaction: any) {
    if (!transaction.toAccountId) {
      throw new BadRequestException('Deposit requires a destination account');
    }

    const account = await this.prisma.account.findUnique({
      where: { id: transaction.toAccountId },
    });

    if (!account) {
      throw new BadRequestException('Destination account not found');
    }

    const newBalance = Number(account.balance) + Number(transaction.amount);
    await this.prisma.account.update({
      where: { id: transaction.toAccountId },
      data: { balance: newBalance },
    });
  }

  private async processWithdrawal(transaction: any) {
    if (!transaction.fromAccountId) {
      throw new BadRequestException('Withdrawal requires a source account');
    }

    const account = await this.prisma.account.findUnique({
      where: { id: transaction.fromAccountId },
    });

    if (!account) {
      throw new BadRequestException('Source account not found');
    }

    const newBalance = Number(account.balance) - Number(transaction.amount);
    if (newBalance < 0) {
      throw new BadRequestException('Insufficient funds');
    }

    await this.prisma.account.update({
      where: { id: transaction.fromAccountId },
      data: { balance: newBalance },
    });
  }

  private async processTransfer(transaction: any) {
    if (!transaction.fromAccountId || !transaction.toAccountId) {
      throw new BadRequestException('Transfer requires both source and destination accounts');
    }

    const [fromAccount, toAccount] = await Promise.all([
      this.prisma.account.findUnique({ where: { id: transaction.fromAccountId } }),
      this.prisma.account.findUnique({ where: { id: transaction.toAccountId } }),
    ]);

    if (!fromAccount || !toAccount) {
      throw new BadRequestException('One or both accounts not found');
    }

    const fromBalance = Number(fromAccount.balance) - Number(transaction.amount);
    if (fromBalance < 0) {
      throw new BadRequestException('Insufficient funds');
    }

    const toBalance = Number(toAccount.balance) + Number(transaction.amount);

    // Update both accounts
    await Promise.all([
      this.prisma.account.update({
        where: { id: transaction.fromAccountId },
        data: { balance: fromBalance },
      }),
      this.prisma.account.update({
        where: { id: transaction.toAccountId },
        data: { balance: toBalance },
      }),
    ]);
  }
}