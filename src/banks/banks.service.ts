import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';
import { CreateBankDto, UpdateBankDto } from './dto/bank.dto';
import { Bank } from './entities/bank.entity';

@Injectable()
export class BanksService {
  constructor(private prisma: PrismaService) {}

  async create(createBankDto: CreateBankDto): Promise<Bank> {
    return this.prisma.bank.create({
      data: createBankDto,
    });
  }

  async findAll(): Promise<Bank[]> {
    return this.prisma.bank.findMany({
      include: {
        accounts: {
          include: {
            user: true,
          },
        },
      },
    });
  }

  async findOne(id: string): Promise<Bank | null> {
    return this.prisma.bank.findUnique({
      where: { id },
      include: {
        accounts: {
          include: {
            user: true,
            fromTransactions: true,
            toTransactions: true,
          },
        },
      },
    });
  }

  async findByCode(code: string): Promise<Bank | null> {
    return this.prisma.bank.findUnique({
      where: { code },
    });
  }

  async update(id: string, updateBankDto: UpdateBankDto): Promise<Bank> {
    return this.prisma.bank.update({
      where: { id },
      data: updateBankDto,
    });
  }

  async remove(id: string): Promise<Bank> {
    return this.prisma.bank.delete({
      where: { id },
    });
  }

  async getBankStats(id: string) {
    const bank = await this.prisma.bank.findUnique({
      where: { id },
      include: {
        accounts: {
          include: {
            fromTransactions: true,
            toTransactions: true,
          },
        },
      },
    });

    if (!bank) return null;

    const totalBalance = bank.accounts.reduce(
      (sum, account) => sum + Number(account.balance),
      0
    );

    const totalTransactions = bank.accounts.reduce(
      (sum, account) =>
        sum + account.fromTransactions.length + account.toTransactions.length,
      0
    );

    return {
      bank: {
        id: bank.id,
        name: bank.name,
        code: bank.code,
        country: bank.country,
      },
      stats: {
        totalAccounts: bank.accounts.length,
        totalBalance,
        totalTransactions,
        isActive: bank.isActive,
      },
    };
  }

  async getActiveBanks(): Promise<Bank[]> {
    return this.prisma.bank.findMany({
      where: { isActive: true },
    });
  }
}