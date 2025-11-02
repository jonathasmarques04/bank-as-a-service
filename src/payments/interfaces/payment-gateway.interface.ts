/**
 * Interface comum para todos os gateways de pagamento
 * Garante que todos os provedores implementem os mesmos métodos básicos
 */

export interface PaymentGatewayInterface {
  /**
   * Nome identificador do gateway
   */
  readonly name: string;

  /**
   * Prioridade do gateway (1 = mais alta prioridade)
   */
  readonly priority: number;

  /**
   * Se o gateway está ativo e disponível para uso
   */
  isActive(): boolean;

  /**
   * Criar um cliente no gateway
   */
  createCustomer(customerData: CreateCustomerDto): Promise<CreateCustomerResponse>;

  /**
   * Criar uma cobrança/pagamento
   */
  createPayment(paymentData: CreatePaymentDto): Promise<CreatePaymentResponse>;

  /**
   * Consultar status de um pagamento
   */
  getPaymentStatus(paymentId: string): Promise<PaymentStatusResponse>;

  /**
   * Cancelar um pagamento (se possível)
   */
  cancelPayment(paymentId: string): Promise<CancelPaymentResponse>;

  /**
   * Processar webhook do gateway
   */
  processWebhook(webhookData: any): Promise<WebhookProcessResponse>;

  /**
   * Validar se o gateway suporta determinado tipo de pagamento
   */
  supportsPaymentMethod(method: PaymentMethod): boolean;

  /**
   * Verificar saúde/conectividade do gateway
   */
  healthCheck(): Promise<HealthCheckResponse>;
}

/**
 * DTOs padronizados para comunicação entre gateways
 */
export interface CreateCustomerDto {
  name: string;
  email: string;
  cpfCnpj: string;
  phone?: string;
  address?: {
    postalCode: string;
    addressNumber: string;
    street?: string;
    city?: string;
    state?: string;
  };
}

export interface CreatePaymentDto {
  customerId: string;
  billingType: PaymentMethod;
  value: number;
  description?: string;
  dueDate: string;
  externalReference?: string;
  
  // Dados específicos do cartão (quando aplicável)
  creditCard?: {
    holderName: string;
    number: string;
    expiryMonth: string;
    expiryYear: string;
    ccv: string;
  };
  
  creditCardHolderInfo?: {
    name: string;
    email: string;
    cpfCnpj: string;
    postalCode: string;
    addressNumber: string;
    phone?: string;
  };
}

/**
 * Respostas padronizadas dos gateways
 */
export interface CreateCustomerResponse {
  success: boolean;
  customerId: string;
  gatewayCustomerId: string;
  gateway: string;
  error?: string;
}

export interface CreatePaymentResponse {
  success: boolean;
  paymentId: string;
  gatewayPaymentId: string;
  gateway: string;
  status: PaymentStatus;
  
  // Dados específicos por tipo de pagamento
  pixQrCode?: string;
  pixCopyPaste?: string;
  boletoBarCode?: string;
  bankSlipUrl?: string;
  creditCardTransactionId?: string;
  
  error?: string;
  retryable?: boolean; // Se o erro permite retry em outro gateway
}

export interface PaymentStatusResponse {
  success: boolean;
  paymentId: string;
  status: PaymentStatus;
  gatewayStatus: string;
  gateway: string;
  paidAmount?: number;
  paidDate?: Date;
  error?: string;
}

export interface CancelPaymentResponse {
  success: boolean;
  paymentId: string;
  gateway: string;
  error?: string;
}

export interface WebhookProcessResponse {
  success: boolean;
  paymentId?: string;
  newStatus?: PaymentStatus;
  gateway: string;
  shouldUpdateTransaction: boolean;
  error?: string;
}

export interface HealthCheckResponse {
  success: boolean;
  gateway: string;
  responseTime: number;
  error?: string;
}

/**
 * Enums padronizados
 */
export enum PaymentMethod {
  PIX = 'PIX',
  BOLETO = 'BOLETO',
  CREDIT_CARD = 'CREDIT_CARD',
  DEBIT_CARD = 'DEBIT_CARD',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
  REFUNDED = 'REFUNDED',
}

/**
 * Tipos de erro para categorização
 */
export enum PaymentErrorType {
  GATEWAY_UNAVAILABLE = 'GATEWAY_UNAVAILABLE',
  INVALID_PAYMENT_DATA = 'INVALID_PAYMENT_DATA',
  INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
  INVALID_CARD = 'INVALID_CARD',
  EXPIRED_CARD = 'EXPIRED_CARD',
  PROCESSING_ERROR = 'PROCESSING_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
}

/**
 * Exception customizada para erros de gateway
 */
export class PaymentGatewayError extends Error {
  constructor(
    public readonly gateway: string,
    public readonly errorType: PaymentErrorType,
    public readonly isRetryable: boolean,
    message: string,
    public readonly originalError?: any
  ) {
    super(message);
    this.name = 'PaymentGatewayError';
  }
}