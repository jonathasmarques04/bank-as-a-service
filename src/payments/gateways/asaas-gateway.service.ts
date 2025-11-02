import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import {
  PaymentGatewayInterface,
  CreateCustomerDto,
  CreatePaymentDto,
  CreateCustomerResponse,
  CreatePaymentResponse,
  PaymentStatusResponse,
  CancelPaymentResponse,
  WebhookProcessResponse,
  HealthCheckResponse,
  PaymentMethod,
  PaymentStatus,
  PaymentErrorType,
  PaymentGatewayError,
} from '../interfaces/payment-gateway.interface';

@Injectable()
export class AsaasGatewayService implements PaymentGatewayInterface {
  private readonly logger = new Logger(AsaasGatewayService.name);
  private readonly httpClient: AxiosInstance;
  
  readonly name = 'ASAAS';
  readonly priority = 1; // Asaas como gateway principal

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('ASAAS_DEV_TOKEN');
    const baseURL = this.configService.get<string>('ASAAS_BASE_URL_DEV');

    if (!apiKey) {
      throw new Error('ASAAS_DEV_TOKEN não configurado');
    }

    this.httpClient = axios.create({
      baseURL: baseURL || 'https://sandbox.asaas.com/api/v3',
      headers: {
        'access_token': apiKey,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    // Interceptors para logging
    this.httpClient.interceptors.request.use(
      (config) => {
        this.logger.debug(`Asaas Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
    );

    this.httpClient.interceptors.response.use(
      (response) => {
        this.logger.debug(`Asaas Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        this.logger.error(`Asaas Error: ${error.response?.status} ${error.config?.url}`, error.response?.data);
        return Promise.reject(this.mapAsaasError(error));
      },
    );
  }

  isActive(): boolean {
    return !!this.configService.get<string>('ASAAS_DEV_TOKEN');
  }

  async createCustomer(customerData: CreateCustomerDto): Promise<CreateCustomerResponse> {
    try {
      const asaasCustomer = {
        name: customerData.name,
        email: customerData.email,
        cpfCnpj: customerData.cpfCnpj,
        phone: customerData.phone,
        postalCode: customerData.address?.postalCode,
        address: customerData.address?.street,
        addressNumber: customerData.address?.addressNumber,
        complement: '',
        province: customerData.address?.city,
        city: customerData.address?.city,
      };

      const response = await this.httpClient.post('/customers', asaasCustomer);

      return {
        success: true,
        customerId: customerData.cpfCnpj, // ID interno
        gatewayCustomerId: response.data.id,
        gateway: this.name,
      };
    } catch (error) {
      this.logger.error('Erro ao criar cliente no Asaas', error);
      return {
        success: false,
        customerId: customerData.cpfCnpj,
        gatewayCustomerId: '',
        gateway: this.name,
        error: error.message,
      };
    }
  }

  async createPayment(paymentData: CreatePaymentDto): Promise<CreatePaymentResponse> {
    try {
      const asaasPayment: any = {
        customer: paymentData.customerId,
        billingType: paymentData.billingType,
        value: paymentData.value,
        dueDate: paymentData.dueDate,
        description: paymentData.description,
        externalReference: paymentData.externalReference,
      };

      // Adicionar dados específicos do cartão se necessário
      if (paymentData.billingType === PaymentMethod.CREDIT_CARD && paymentData.creditCard) {
        asaasPayment.creditCard = paymentData.creditCard;
        asaasPayment.creditCardHolderInfo = paymentData.creditCardHolderInfo;
      }

      const response = await this.httpClient.post('/payments', asaasPayment);
      const payment = response.data;

      const result: CreatePaymentResponse = {
        success: true,
        paymentId: paymentData.externalReference || payment.id,
        gatewayPaymentId: payment.id,
        gateway: this.name,
        status: this.mapAsaasStatusToInternal(payment.status),
        retryable: false,
      };

      // Adicionar dados específicos baseados no tipo de pagamento
      if (paymentData.billingType === PaymentMethod.PIX) {
        result.pixQrCode = payment.qrCode?.encodedImage;
        result.pixCopyPaste = payment.qrCode?.payload;
      } else if (paymentData.billingType === PaymentMethod.BOLETO) {
        result.boletoBarCode = payment.barCode;
        result.bankSlipUrl = payment.bankSlipUrl;
      } else if (paymentData.billingType === PaymentMethod.CREDIT_CARD) {
        result.creditCardTransactionId = payment.creditCardTransactionId;
      }

      return result;
    } catch (error) {
      this.logger.error('Erro ao criar pagamento no Asaas', error);
      return {
        success: false,
        paymentId: paymentData.externalReference || '',
        gatewayPaymentId: '',
        gateway: this.name,
        status: PaymentStatus.FAILED,
        error: error.message,
        retryable: error.isRetryable || false,
      };
    }
  }

  async getPaymentStatus(paymentId: string): Promise<PaymentStatusResponse> {
    try {
      const response = await this.httpClient.get(`/payments/${paymentId}`);
      const payment = response.data;

      return {
        success: true,
        paymentId: paymentId,
        status: this.mapAsaasStatusToInternal(payment.status),
        gatewayStatus: payment.status,
        gateway: this.name,
        paidAmount: payment.value,
        paidDate: payment.paymentDate ? new Date(payment.paymentDate) : undefined,
      };
    } catch (error) {
      this.logger.error('Erro ao consultar status no Asaas', error);
      return {
        success: false,
        paymentId: paymentId,
        status: PaymentStatus.FAILED,
        gatewayStatus: 'ERROR',
        gateway: this.name,
        error: error.message,
      };
    }
  }

  async cancelPayment(paymentId: string): Promise<CancelPaymentResponse> {
    try {
      await this.httpClient.delete(`/payments/${paymentId}`);

      return {
        success: true,
        paymentId: paymentId,
        gateway: this.name,
      };
    } catch (error) {
      this.logger.error('Erro ao cancelar pagamento no Asaas', error);
      return {
        success: false,
        paymentId: paymentId,
        gateway: this.name,
        error: error.message,
      };
    }
  }

  async processWebhook(webhookData: any): Promise<WebhookProcessResponse> {
    try {
      const { event, payment } = webhookData;

      if (!payment || !payment.id) {
        return {
          success: false,
          gateway: this.name,
          shouldUpdateTransaction: false,
          error: 'Dados inválidos no webhook',
        };
      }

      const internalStatus = this.mapAsaasStatusToInternal(payment.status);

      return {
        success: true,
        paymentId: payment.id,
        newStatus: internalStatus,
        gateway: this.name,
        shouldUpdateTransaction: true,
      };
    } catch (error) {
      this.logger.error('Erro ao processar webhook do Asaas', error);
      return {
        success: false,
        gateway: this.name,
        shouldUpdateTransaction: false,
        error: error.message,
      };
    }
  }

  supportsPaymentMethod(method: PaymentMethod): boolean {
    const supportedMethods = [
      PaymentMethod.PIX,
      PaymentMethod.BOLETO,
      PaymentMethod.CREDIT_CARD,
    ];
    return supportedMethods.includes(method);
  }

  async healthCheck(): Promise<HealthCheckResponse> {
    const startTime = Date.now();
    try {
      await this.httpClient.get('/finance/balance');
      const responseTime = Date.now() - startTime;

      return {
        success: true,
        gateway: this.name,
        responseTime,
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        success: false,
        gateway: this.name,
        responseTime,
        error: error.message,
      };
    }
  }

  /**
   * Mapear status do Asaas para status interno
   */
  private mapAsaasStatusToInternal(asaasStatus: string): PaymentStatus {
    const statusMap: { [key: string]: PaymentStatus } = {
      'PENDING': PaymentStatus.PENDING,
      'AWAITING_PAYMENT': PaymentStatus.PENDING,
      'CONFIRMED': PaymentStatus.PROCESSING,
      'RECEIVED': PaymentStatus.COMPLETED,
      'RECEIVED_IN_CASH': PaymentStatus.COMPLETED,
      'OVERDUE': PaymentStatus.EXPIRED,
      'REFUNDED': PaymentStatus.REFUNDED,
      'CANCELLED': PaymentStatus.CANCELLED,
      'CHARGEBACK_REQUESTED': PaymentStatus.FAILED,
      'CHARGEBACK_DISPUTE': PaymentStatus.FAILED,
      'AWAITING_CHARGEBACK_REVERSAL': PaymentStatus.FAILED,
    };

    return statusMap[asaasStatus] || PaymentStatus.PENDING;
  }

  /**
   * Mapear erros do Asaas para erros padronizados
   */
  private mapAsaasError(error: any): PaymentGatewayError {
    const response = error.response;
    let errorType = PaymentErrorType.PROCESSING_ERROR;
    let isRetryable = false;

    if (!response) {
      errorType = PaymentErrorType.NETWORK_ERROR;
      isRetryable = true;
    } else {
      switch (response.status) {
        case 401:
          errorType = PaymentErrorType.AUTHENTICATION_ERROR;
          isRetryable = true; // ✅ Permitir retry em outro gateway quando credenciais estão inválidas
          break;
        case 400:
          errorType = PaymentErrorType.INVALID_PAYMENT_DATA;
          isRetryable = false; // Dados inválidos não devem ser retentados
          break;
        case 500:
        case 502:
        case 503:
        case 504:
          errorType = PaymentErrorType.GATEWAY_UNAVAILABLE;
          isRetryable = true;
          break;
        default:
          errorType = PaymentErrorType.PROCESSING_ERROR;
          isRetryable = true;
      }
    }

    return new PaymentGatewayError(
      this.name,
      errorType,
      isRetryable,
      error.message || 'Erro no gateway Asaas',
      error
    );
  }
}