import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PaymentGatewayInterface,
  CreateCustomerDto,
  CreatePaymentDto,
  CreateCustomerResponse,
  CreatePaymentResponse,
  PaymentStatusResponse,
  CancelPaymentResponse,
  PaymentMethod,
  PaymentStatus,
  PaymentErrorType,
  PaymentGatewayError,
} from '../interfaces/payment-gateway.interface';

export interface GatewayAttempt {
  gateway: string;
  attemptNumber: number;
  timestamp: Date;
  success: boolean;
  error?: string;
  errorType?: PaymentErrorType;
  responseTime: number;
}

export interface PaymentResult extends CreatePaymentResponse {
  attempts: GatewayAttempt[];
  totalAttempts: number;
  finalGateway?: string;
  processingTime: number;
}

@Injectable()
export class PaymentGatewayManager {
  private readonly logger = new Logger(PaymentGatewayManager.name);
  private readonly gateways: Map<string, PaymentGatewayInterface> = new Map();
  private readonly gatewayPriorities: string[] = [];

  constructor(private configService: ConfigService) {}

  /**
   * Registrar um gateway no manager
   */
  registerGateway(gateway: PaymentGatewayInterface): void {
    this.gateways.set(gateway.name, gateway);
    this.updateGatewayPriorities();
    this.logger.log(`Gateway ${gateway.name} registrado com prioridade ${gateway.priority}`);
  }

  /**
   * Processar pagamento com retentativa transparente
   */
  async processPayment(
    paymentData: CreatePaymentDto,
    options?: {
      maxRetries?: number;
      skipGateways?: string[];
      forceGateway?: string;
    }
  ): Promise<PaymentResult> {
    const startTime = Date.now();
    const attempts: GatewayAttempt[] = [];
    const maxRetries = options?.maxRetries || 3;
    
    this.logger.log(`Iniciando processamento de pagamento: ${paymentData.billingType} R$ ${paymentData.value}`);

    // Se forçar um gateway específico
    if (options?.forceGateway) {
      const gateway = this.gateways.get(options.forceGateway);
      if (!gateway) {
        throw new Error(`Gateway ${options.forceGateway} não encontrado`);
      }
      return this.attemptSingleGateway(gateway, paymentData, attempts, startTime);
    }

    // Obter lista de gateways ativos e ordenados por prioridade
    const availableGateways = this.getAvailableGateways(
      paymentData.billingType,
      options?.skipGateways || []
    );

    if (availableGateways.length === 0) {
      throw new Error('Nenhum gateway disponível para processar o pagamento');
    }

    // Tentar cada gateway em ordem de prioridade
    for (const gateway of availableGateways.slice(0, maxRetries)) {
      try {
        const result = await this.attemptSingleGateway(gateway, paymentData, attempts, startTime);
        
        if (result.success) {
          this.logger.log(`Pagamento aprovado no gateway ${gateway.name} na tentativa ${attempts.length}`);
          return result;
        }

        // Se falhou mas não é retryable, parar tentativas
        if (!result.retryable) {
          this.logger.warn(`Pagamento falhou no ${gateway.name} - erro não retentável: ${result.error}`);
          break;
        }

      } catch (error) {
        this.logger.error(`Erro crítico no gateway ${gateway.name}:`, error);
        
        // Se for erro de dados inválidos, não tentar outros gateways
        if (error instanceof PaymentGatewayError && !error.isRetryable) {
          break;
        }
      }
    }

    // Se chegou aqui, todos os gateways falharam
    const processingTime = Date.now() - startTime;
    return {
      success: false,
      paymentId: paymentData.externalReference || '',
      gatewayPaymentId: '',
      gateway: 'NONE',
      status: PaymentStatus.FAILED,
      error: 'Falha em todos os gateways disponíveis',
      attempts,
      totalAttempts: attempts.length,
      processingTime,
    };
  }

  /**
   * Criar cliente com retentativa transparente
   */
  async createCustomer(
    customerData: CreateCustomerDto,
    options?: { preferredGateway?: string }
  ): Promise<{ [gatewayName: string]: CreateCustomerResponse }> {
    const results: { [gatewayName: string]: CreateCustomerResponse } = {};
    
    // Se especificar gateway preferido, tentar primeiro
    if (options?.preferredGateway) {
      const gateway = this.gateways.get(options.preferredGateway);
      if (gateway?.isActive()) {
        results[gateway.name] = await gateway.createCustomer(customerData);
      }
    }

    // Criar cliente em todos os gateways ativos (para ter backup)
    for (const [name, gateway] of this.gateways) {
      if (gateway.isActive() && !results[name]) {
        try {
          results[name] = await gateway.createCustomer(customerData);
          this.logger.log(`Cliente criado no gateway ${name}: ${results[name].success ? 'Sucesso' : 'Falha'}`);
        } catch (error) {
          this.logger.error(`Erro ao criar cliente no ${name}:`, error);
          results[name] = {
            success: false,
            customerId: customerData.cpfCnpj,
            gatewayCustomerId: '',
            gateway: name,
            error: error.message,
          };
        }
      }
    }

    return results;
  }

  /**
   * Consultar status de pagamento em todos os gateways
   */
  async getPaymentStatus(paymentId: string): Promise<PaymentStatusResponse[]> {
    const promises = Array.from(this.gateways.values())
      .filter(gateway => gateway.isActive())
      .map(async (gateway) => {
        try {
          return await gateway.getPaymentStatus(paymentId);
        } catch (error) {
          this.logger.error(`Erro ao consultar status no ${gateway.name}:`, error);
          return {
            success: false,
            paymentId,
            status: PaymentStatus.FAILED,
            gatewayStatus: 'ERROR',
            gateway: gateway.name,
            error: error.message,
          };
        }
      });

    return Promise.all(promises);
  }

  /**
   * Health check de todos os gateways
   */
  async healthCheck(): Promise<{ [gatewayName: string]: boolean }> {
    const results: { [gatewayName: string]: boolean } = {};
    
    for (const [name, gateway] of this.gateways) {
      try {
        const health = await gateway.healthCheck();
        results[name] = health.success;
      } catch (error) {
        this.logger.error(`Health check falhou para ${name}:`, error);
        results[name] = false;
      }
    }

    return results;
  }

  /**
   * Obter estatísticas de performance dos gateways
   */
  getGatewayStats(): { [gatewayName: string]: any } {
    // TODO: Implementar métricas de performance
    // - Taxa de sucesso por gateway
    // - Tempo médio de resposta
    // - Tipos de erro mais comuns
    // - Volume de transações
    return {};
  }

  /**
   * Tentar pagamento em um gateway específico
   */
  private async attemptSingleGateway(
    gateway: PaymentGatewayInterface,
    paymentData: CreatePaymentDto,
    attempts: GatewayAttempt[],
    startTime: number
  ): Promise<PaymentResult> {
    const attemptStartTime = Date.now();
    
    try {
      const result = await gateway.createPayment(paymentData);
      const responseTime = Date.now() - attemptStartTime;

      attempts.push({
        gateway: gateway.name,
        attemptNumber: attempts.length + 1,
        timestamp: new Date(),
        success: result.success,
        error: result.error,
        responseTime,
      });

      return {
        ...result,
        attempts,
        totalAttempts: attempts.length,
        finalGateway: gateway.name,
        processingTime: Date.now() - startTime,
      };

    } catch (error) {
      const responseTime = Date.now() - attemptStartTime;

      attempts.push({
        gateway: gateway.name,
        attemptNumber: attempts.length + 1,
        timestamp: new Date(),
        success: false,
        error: error.message,
        errorType: error instanceof PaymentGatewayError ? error.errorType : PaymentErrorType.PROCESSING_ERROR,
        responseTime,
      });

      throw error;
    }
  }

  /**
   * Obter gateways disponíveis ordenados por prioridade
   */
  private getAvailableGateways(
    paymentMethod: PaymentMethod,
    skipGateways: string[] = []
  ): PaymentGatewayInterface[] {
    return this.gatewayPriorities
      .map(name => this.gateways.get(name))
      .filter(gateway => 
        gateway && 
        gateway.isActive() && 
        gateway.supportsPaymentMethod(paymentMethod) &&
        !skipGateways.includes(gateway.name)
      ) as PaymentGatewayInterface[];
  }

  /**
   * Atualizar ordem de prioridade dos gateways
   */
  private updateGatewayPriorities(): void {
    this.gatewayPriorities.length = 0;
    
    Array.from(this.gateways.values())
      .sort((a, b) => a.priority - b.priority)
      .forEach(gateway => {
        this.gatewayPriorities.push(gateway.name);
      });

    this.logger.debug(`Prioridade dos gateways: ${this.gatewayPriorities.join(' > ')}`);
  }

  /**
   * Obter lista de gateways registrados
   */
  getRegisteredGateways(): string[] {
    return Array.from(this.gateways.keys());
  }

  /**
   * Verificar se um gateway está ativo
   */
  isGatewayActive(gatewayName: string): boolean {
    const gateway = this.gateways.get(gatewayName);
    return gateway ? gateway.isActive() : false;
  }
}