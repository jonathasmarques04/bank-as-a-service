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
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto, UpdateTransactionDto } from './dto/transaction.dto';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  create(@Body() createTransactionDto: CreateTransactionDto) {
    return this.transactionsService.create(createTransactionDto);
  }

  @Get()
  findAll(
    @Query('userId') userId?: string,
    @Query('accountId') accountId?: string,
  ) {
    if (userId) {
      return this.transactionsService.findByUser(userId);
    }
    if (accountId) {
      return this.transactionsService.findByAccount(accountId);
    }
    return this.transactionsService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const transaction = await this.transactionsService.findOne(id);
    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }
    return transaction;
  }

  @Post(':id/process')
  async processTransaction(@Param('id') id: string) {
    try {
      return await this.transactionsService.processTransaction(id);
    } catch (error) {
      throw new NotFoundException(`Transaction with ID ${id} not found or could not be processed`);
    }
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateTransactionDto: UpdateTransactionDto) {
    try {
      return await this.transactionsService.update(id, updateTransactionDto);
    } catch (error) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }
  }
}