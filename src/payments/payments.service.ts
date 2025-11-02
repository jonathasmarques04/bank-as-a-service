import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';
import { AsaasApiService } from './services/asaas-api.service';
import { CreateCustomerDto, CreatePaymentDto, CreateCreditCardPaymentDto } from './dto/payment.dto';
import { AsaasCustomer, AsaasPayment, AsaasPixQrCode } from './entities/asaas.entity';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private prisma: PrismaService,
    private asaasApi: AsaasApiService,
  ) {}

  // ===== CLIENTES ASAAS =====

  async createAsaasCustomer(createCustomerDto: CreateCustomerDto, userId?: string): Promise<AsaasCustomer> {
    try {
      const asaasCustomer = await this.asaasApi.createCustomer(createCustomerDto);

      // Se temos um userId, podemos associar o customer Asaas ao usuário do BaaS
      if (userId) {
        await this.prisma.user.update({
          where: { id: userId },
          data: {
            // Aqui podemos adicionar um campo asaasCustomerId no modelo User futuramente
            // asaasCustomerId: asaasCustomer.id
          },
        });
      }

      this.logger.log(`Asaas customer created: ${asaasCustomer.id} for user: ${userId || 'no user'}`);
      return asaasCustomer;
    } catch (error) {
      this.logger.error('Failed to create Asaas customer:', error);
      throw new BadRequestException(`Failed to create customer: ${error.message}`);
    }
  }

  async getAsaasCustomer(customerId: string): Promise<AsaasCustomer> {
    try {
      return await this.asaasApi.getCustomer(customerId);
    } catch (error) {
      this.logger.error(`Failed to get Asaas customer ${customerId}:`, error);
      throw new NotFoundException(`Customer not found: ${customerId}`);
    }
  }

  async listAsaasCustomers(limit: number = 20, offset: number = 0) {
    try {
      return await this.asaasApi.listCustomers(limit, offset);
    } catch (error) {
      this.logger.error('Failed to list Asaas customers:', error);
      throw new BadRequestException(`Failed to list customers: ${error.message}`);
    }
  }

  // ===== COBRANÇAS =====

  async createPayment(createPaymentDto: CreatePaymentDto, userId?: string): Promise<{ payment: AsaasPayment; transaction: any }> {
    try {
      // 1. Criar cobrança no Asaas
      const asaasPayment = await this.asaasApi.createPayment(createPaymentDto);

      // 2. Criar transação correspondente no BaaS
      const transaction = await this.prisma.transaction.create({
        data: {
          amount: createPaymentDto.value,
          currency: 'BRL',
          description: createPaymentDto.description || `Cobrança ${createPaymentDto.billingType}`,
          reference: `ASAAS_${asaasPayment.id}`,
          status: 'PENDING',
          transactionType: this.mapBillingTypeToTransactionType(createPaymentDto.billingType) as any,
          userId: userId || '', // Se não tiver userId, usar string vazia por enquanto
          fromAccountId: '', // Conta origem será definida quando pago
          toAccountId: '', // Conta destino será definida quando pago
          externalReference: asaasPayment.id,
          paymentMethod: createPaymentDto.billingType,
          dueDate: new Date(createPaymentDto.dueDate),
        },
      });

      this.logger.log(`Payment created - Asaas: ${asaasPayment.id}, Transaction: ${transaction.id}`);
      return { payment: asaasPayment, transaction };
    } catch (error) {
      this.logger.error('Failed to create payment:', error);
      throw new BadRequestException(`Failed to create payment: ${error.message}`);
    }
  }

  async createCreditCardPayment(createCreditCardPaymentDto: CreateCreditCardPaymentDto, userId?: string): Promise<{ payment: AsaasPayment; transaction: any }> {
    try {
      // 1. Criar cobrança no cartão de crédito no Asaas
      const asaasPayment = await this.asaasApi.createCreditCardPayment(createCreditCardPaymentDto);

      // 2. Criar transação correspondente no BaaS
      const transaction = await this.prisma.transaction.create({
        data: {
          amount: createCreditCardPaymentDto.value,
          currency: 'BRL',
          description: createCreditCardPaymentDto.description || 'Pagamento Cartão de Crédito',
          reference: `ASAAS_CC_${asaasPayment.id}`,
          status: 'PROCESSING' as any, // Cartão geralmente processa mais rápido
          transactionType: 'CREDIT_CARD_PAYMENT' as any,
          userId: userId || '',
          fromAccountId: '',
          toAccountId: '',
          externalReference: asaasPayment.id,
        },
      });

      this.logger.log(`Credit card payment created - Asaas: ${asaasPayment.id}, Transaction: ${transaction.id}`);
      return { payment: asaasPayment, transaction };
    } catch (error) {
      this.logger.error('Failed to create credit card payment:', error);
      throw new BadRequestException(`Failed to create credit card payment: ${error.message}`);
    }
  }

  async getPayment(paymentId: string): Promise<AsaasPayment> {
    try {
      return await this.asaasApi.getPayment(paymentId);
    } catch (error) {
      this.logger.error(`Failed to get payment ${paymentId}:`, error);
      throw new NotFoundException(`Payment not found: ${paymentId}`);
    }
  }

  async listPayments(customerId?: string, limit: number = 20, offset: number = 0) {
    try {
      return await this.asaasApi.listPayments(customerId, limit, offset);
    } catch (error) {
      this.logger.error('Failed to list payments:', error);
      throw new BadRequestException(`Failed to list payments: ${error.message}`);
    }
  }

  // ===== PIX =====

  async getPixQrCode(paymentId: string): Promise<AsaasPixQrCode> {
    try {
      const qrCode = await this.asaasApi.getPixQrCode(paymentId);
      this.logger.log(`PIX QR Code retrieved for payment: ${paymentId}`);
      return qrCode;
    } catch (error) {
      this.logger.error(`Failed to get PIX QR Code for payment ${paymentId}:`, error);
      throw new NotFoundException(`PIX QR Code not found for payment: ${paymentId}`);
    }
  }

  // ===== WEBHOOKS =====

  async handleAsaasWebhook(webhookData: any): Promise<void> {
    try {
      this.logger.log(`Received Asaas webhook: ${webhookData.event} for payment: ${webhookData.payment?.id}`);

      if (!webhookData.payment?.id) {
        this.logger.warn('Webhook without payment ID, skipping');
        return;
      }

      // Buscar transação correspondente
      const transaction = await this.prisma.transaction.findFirst({
        where: {
          reference: `ASAAS_${webhookData.payment.id}`,
        },
      });

      if (!transaction) {
        this.logger.warn(`Transaction not found for Asaas payment: ${webhookData.payment.id}`);
        return;
      }

      // Atualizar status da transação baseado no evento do webhook
      const newStatus = this.mapAsaasStatusToBaasStatus(webhookData.payment.status);
      
      await this.prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          status: newStatus as any,
          processedAt: webhookData.payment.paymentDate ? new Date(webhookData.payment.paymentDate) : undefined,
        },
      });

      this.logger.log(`Transaction ${transaction.id} status updated to: ${newStatus}`);
    } catch (error) {
      this.logger.error('Failed to handle Asaas webhook:', error);
      throw error;
    }
  }

  // ===== UTILITY METHODS =====

  async checkAsaasConnection(): Promise<boolean> {
    return await this.asaasApi.checkApiConnection();
  }

  private mapBillingTypeToTransactionType(billingType: string): string {
    const mapping = {
      'PIX': 'PIX_PAYMENT',
      'BOLETO': 'BOLETO_PAYMENT',
      'CREDIT_CARD': 'CREDIT_CARD_PAYMENT',
      'DEBIT_CARD': 'DEBIT_CARD_PAYMENT',
      'TRANSFER': 'TRANSFER',
      'DEPOSIT': 'DEPOSIT',
    };
    return mapping[billingType] || 'PAYMENT';
  }

  private mapAsaasStatusToBaasStatus(asaasStatus: string): string {
    const mapping = {
      'PENDING': 'PENDING',
      'RECEIVED': 'COMPLETED',
      'CONFIRMED': 'COMPLETED',
      'OVERDUE': 'FAILED',
      'REFUNDED': 'REFUNDED',
      'RECEIVED_IN_CASH': 'COMPLETED',
      'REFUND_REQUESTED': 'REFUND_REQUESTED',
      'REFUND_IN_PROGRESS': 'REFUND_IN_PROGRESS',
      'CHARGEBACK_REQUESTED': 'DISPUTED',
      'CHARGEBACK_DISPUTE': 'DISPUTED',
      'AWAITING_CHARGEBACK_REVERSAL': 'DISPUTED',
      'DUNNING_REQUESTED': 'PENDING',
      'DUNNING_RECEIVED': 'COMPLETED',
      'AWAITING_RISK_ANALYSIS': 'PROCESSING',
    };
    return mapping[asaasStatus] || 'PROCESSING';
  }
}