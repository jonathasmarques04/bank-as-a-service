import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  NotFoundException,
  Query,
} from '@nestjs/common';
import { AccountsService } from './accounts.service';
import { CreateAccountDto, UpdateAccountDto } from './dto/account.dto';

@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Post()
  create(@Body() createAccountDto: CreateAccountDto) {
    return this.accountsService.create(createAccountDto);
  }

  @Get()
  findAll(@Query('userId') userId?: string, @Query('bankId') bankId?: string) {
    if (userId) {
      return this.accountsService.findByUser(userId);
    }
    if (bankId) {
      return this.accountsService.findByBank(bankId);
    }
    return this.accountsService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const account = await this.accountsService.findOne(id);
    if (!account) {
      throw new NotFoundException(`Account with ID ${id} not found`);
    }
    return account;
  }

  @Get(':id/balance')
  async getBalance(@Param('id') id: string) {
    const balance = await this.accountsService.getAccountBalance(id);
    if (!balance) {
      throw new NotFoundException(`Account with ID ${id} not found`);
    }
    return balance;
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateAccountDto: UpdateAccountDto) {
    try {
      return await this.accountsService.update(id, updateAccountDto);
    } catch (error) {
      throw new NotFoundException(`Account with ID ${id} not found`);
    }
  }

  @Patch(':id/balance')
  async updateBalance(@Param('id') id: string, @Body('balance') balance: number) {
    try {
      return await this.accountsService.updateBalance(id, balance);
    } catch (error) {
      throw new NotFoundException(`Account with ID ${id} not found`);
    }
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    try {
      return await this.accountsService.remove(id);
    } catch (error) {
      throw new NotFoundException(`Account with ID ${id} not found`);
    }
  }
}