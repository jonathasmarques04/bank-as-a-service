import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  NotFoundException,
} from '@nestjs/common';
import { BanksService } from './banks.service';
import { CreateBankDto, UpdateBankDto } from './dto/bank.dto';
import { Public } from '../auth/decorators/public.decorator';

@Controller('banks')
export class BanksController {
  constructor(private readonly banksService: BanksService) {}

  @Post()
  create(@Body() createBankDto: CreateBankDto) {
    return this.banksService.create(createBankDto);
  }

  @Public()
  @Get()
  findAll() {
    return this.banksService.findAll();
  }

  @Public()
  @Get('active')
  getActiveBanks() {
    return this.banksService.getActiveBanks();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const bank = await this.banksService.findOne(id);
    if (!bank) {
      throw new NotFoundException(`Bank with ID ${id} not found`);
    }
    return bank;
  }

  @Get(':id/stats')
  async getBankStats(@Param('id') id: string) {
    const stats = await this.banksService.getBankStats(id);
    if (!stats) {
      throw new NotFoundException(`Bank with ID ${id} not found`);
    }
    return stats;
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() updateBankDto: UpdateBankDto) {
    try {
      return await this.banksService.update(id, updateBankDto);
    } catch (error) {
      throw new NotFoundException(`Bank with ID ${id} not found`);
    }
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    try {
      return await this.banksService.remove(id);
    } catch (error) {
      throw new NotFoundException(`Bank with ID ${id} not found`);
    }
  }
}