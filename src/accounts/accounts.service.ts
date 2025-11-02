import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';
import { CreateAccountDto, UpdateAccountDto } from './dto/account.dto';
import { Account } from './entities/account.entity';

@Injectable()
export class AccountsService {
  constructor(private prisma: PrismaService) {}

  async create(createAccountDto: CreateAccountDto): Promise<Account> {
    return this.prisma.account.create({
      data: createAccountDto,
    });
  }

  async findAll(): Promise<Account[]> {
    return this.prisma.account.findMany({
      include: {
        user: true,
        bank: true,
        fromTransactions: true,
        toTransactions: true,
      },
    });
  }

  async findOne(id: string): Promise<Account | null> {
    return this.prisma.account.findUnique({
      where: { id },
      include: {
        user: true,
        bank: true,
        fromTransactions: {
          include: {
            user: true,
            toAccount: true,
          },
        },
        toTransactions: {
          include: {
            user: true,
            fromAccount: true,
          },
        },
      },
    });
  }

  async findByUser(userId: string): Promise<Account[]> {
    return this.prisma.account.findMany({
      where: { userId },
      include: {
        bank: true,
        fromTransactions: true,
        toTransactions: true,
      },
    });
  }

  async findByBank(bankId: string): Promise<Account[]> {
    return this.prisma.account.findMany({
      where: { bankId },
      include: {
        user: true,
        fromTransactions: true,
        toTransactions: true,
      },
    });
  }

  async update(id: string, updateAccountDto: UpdateAccountDto): Promise<Account> {
    return this.prisma.account.update({
      where: { id },
      data: updateAccountDto,
    });
  }

  async remove(id: string): Promise<Account> {
    return this.prisma.account.delete({
      where: { id },
    });
  }

  async getAccountBalance(id: string): Promise<{ balance: number; currency: string } | null> {
    const account = await this.prisma.account.findUnique({
      where: { id },
      select: {
        balance: true,
        currency: true,
      },
    });

    if (!account) return null;

    return {
      balance: Number(account.balance),
      currency: account.currency,
    };
  }

  async updateBalance(id: string, newBalance: number): Promise<Account> {
    return this.prisma.account.update({
      where: { id },
      data: { balance: newBalance },
    });
  }
}