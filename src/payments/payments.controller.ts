import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsServiceV2 } from './payments-v2.service';
import { CreateCustomerDto, CreatePaymentDto, CreateCreditCardPaymentDto } from './dto/payment.dto';
import { CreatePaymentDto as GatewayCreatePaymentDto } from './interfaces/payment-gateway.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Public } from '../auth/decorators/public.decorator';

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly paymentsServiceV2: PaymentsServiceV2,
  ) {}

  // ===== STATUS DA INTEGRAÇÃO =====

  @Public()
  @Get('status')
  @HttpCode(HttpStatus.OK)
  async getStatus() {
    const isConnected = await this.paymentsService.checkAsaasConnection();
    return {
      status: isConnected ? 'OK' : 'ERROR',
      provider: 'Asaas',
      environment: 'sandbox',
      timestamp: new Date().toISOString(),
    };
  }

  // ===== CLIENTES ASAAS =====

  @Post('customers')
  @UseGuards(JwtAuthGuard)
  async createCustomer(@Body() createCustomerDto: CreateCustomerDto, @Request() req: any) {
    const userId = req.user?.id;
    return this.paymentsService.createAsaasCustomer(createCustomerDto, userId);
  }

  @Get('customers/:customerId')
  @UseGuards(JwtAuthGuard)
  async getCustomer(@Param('customerId') customerId: string) {
    return this.paymentsService.getAsaasCustomer(customerId);
  }

  @Get('customers')
  @UseGuards(JwtAuthGuard)
  async listCustomers(
    @Query('limit') limit: string = '20',
    @Query('offset') offset: string = '0',
  ) {
    return this.paymentsService.listAsaasCustomers(
      parseInt(limit, 10),
      parseInt(offset, 10),
    );
  }

  // ===== COBRANÇAS =====

  @Post('charges')
  @UseGuards(JwtAuthGuard)
  async createPayment(@Body() createPaymentDto: CreatePaymentDto, @Request() req: any) {
    const userId = req.user?.id;
    
    // Converter para o formato do gateway (o PaymentsServiceV2 internamente fará a conversão completa)
    const gatewayDto: GatewayCreatePaymentDto = {
      customerId: createPaymentDto.customer || '', // Será preenchido pelo service
      billingType: createPaymentDto.billingType as any,
      value: createPaymentDto.value,
      description: createPaymentDto.description,
      dueDate: createPaymentDto.dueDate,
      externalReference: createPaymentDto.externalReference,
    };
    
    // Usar o serviço V2 com retentativa transparente
    return this.paymentsServiceV2.createPayment(gatewayDto, userId);
  }

  @Post('charges/credit-card')
  @UseGuards(JwtAuthGuard)
  async createCreditCardPayment(
    @Body() createCreditCardPaymentDto: CreateCreditCardPaymentDto,
    @Request() req: any,
  ) {
    const userId = req.user?.id;
    return this.paymentsService.createCreditCardPayment(createCreditCardPaymentDto, userId);
  }

  @Get('charges/:paymentId')
  @UseGuards(JwtAuthGuard)
  async getPayment(@Param('paymentId') paymentId: string) {
    return this.paymentsService.getPayment(paymentId);
  }

  @Get('charges')
  @UseGuards(JwtAuthGuard)
  async listPayments(
    @Query('customerId') customerId?: string,
    @Query('limit') limit: string = '20',
    @Query('offset') offset: string = '0',
  ) {
    return this.paymentsService.listPayments(
      customerId,
      parseInt(limit, 10),
      parseInt(offset, 10),
    );
  }

  // ===== PIX =====

  @Get('charges/:paymentId/pix-qrcode')
  @UseGuards(JwtAuthGuard)
  async getPixQrCode(@Param('paymentId') paymentId: string) {
    return this.paymentsService.getPixQrCode(paymentId);
  }

  // ===== WEBHOOKS =====

  @Public()
  @Post('webhooks/asaas')
  @HttpCode(HttpStatus.OK)
  async handleAsaasWebhook(@Body() webhookData: any) {
    await this.paymentsService.handleAsaasWebhook(webhookData);
    return { received: true };
  }
}