import { IsString, IsEmail, IsOptional, IsNumber, IsEnum, IsDateString, ValidateNested, IsObject } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCustomerDto {
  @IsString()
  name: string;

  @IsString()
  cpfCnpj: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  mobilePhone?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsOptional()
  addressNumber?: string;

  @IsString()
  @IsOptional()
  complement?: string;

  @IsString()
  @IsOptional()
  province?: string;

  @IsString()
  @IsOptional()
  postalCode?: string;

  @IsString()
  @IsOptional()
  city?: string;

  @IsString()
  @IsOptional()
  state?: string;
}

export class CreatePaymentDto {
  @IsString()
  customer: string;

  @IsEnum(['BOLETO', 'CREDIT_CARD', 'PIX', 'DEBIT_CARD', 'TRANSFER', 'DEPOSIT'])
  billingType: 'BOLETO' | 'CREDIT_CARD' | 'PIX' | 'DEBIT_CARD' | 'TRANSFER' | 'DEPOSIT';

  @IsNumber()
  value: number;

  @IsDateString()
  dueDate: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  externalReference?: string;

  @IsNumber()
  @IsOptional()
  installmentCount?: number;

  @IsNumber()
  @IsOptional()
  installmentValue?: number;
}

export class CreditCardDto {
  @IsString()
  holderName: string;

  @IsString()
  number: string;

  @IsString()
  expiryMonth: string;

  @IsString()
  expiryYear: string;

  @IsString()
  ccv: string;
}

export class CreditCardHolderInfoDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  cpfCnpj: string;

  @IsString()
  postalCode: string;

  @IsString()
  addressNumber: string;

  @IsString()
  @IsOptional()
  addressComplement?: string;

  @IsString()
  phone: string;

  @IsString()
  mobilePhone: string;
}

export class CreateCreditCardPaymentDto extends CreatePaymentDto {
  @ValidateNested()
  @Type(() => CreditCardDto)
  creditCard: CreditCardDto;

  @ValidateNested()
  @Type(() => CreditCardHolderInfoDto)
  creditCardHolderInfo: CreditCardHolderInfoDto;
}