import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';
import { PaymentGatewayManager, PaymentResult } from './services/payment-gateway-manager.service';
import { AsaasGatewayService } from './gateways/asaas-gateway.service';
import { MercadoPagoGatewayService } from './gateways/mercadopago-gateway.service';
import {
    CreatePaymentDto,
    CreateCustomerDto,
    PaymentMethod,
    PaymentStatus,
} from './interfaces/payment-gateway.interface';

@Injectable()
export class PaymentsServiceV2 implements OnModuleInit {
    private readonly logger = new Logger(PaymentsServiceV2.name);

    constructor(
        private prisma: PrismaService,
        private gatewayManager: PaymentGatewayManager,
        private asaasGateway: AsaasGatewayService,
        private mercadoPagoGateway: MercadoPagoGatewayService,
    ) { }

    /**
     * Inicializar e registrar todos os gateways disponíveis
     */
    async onModuleInit() {
        // Registrar gateways no manager
        this.gatewayManager.registerGateway(this.asaasGateway);
        this.gatewayManager.registerGateway(this.mercadoPagoGateway);

        this.logger.log('PaymentsService inicializado com retentativa transparente');

        // Verificar saúde dos gateways na inicialização
        const healthStatus = await this.gatewayManager.healthCheck();
        this.logger.log('Status dos gateways:', healthStatus);
    }

    /**
     * Criar pagamento com retentativa transparente
     */
    async createPayment(createPaymentDto: CreatePaymentDto, userId: string) {
        const startTime = Date.now();

        try {
            // 1. Buscar/criar cliente nos gateways
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
            });

            if (!user) {
                throw new Error('Usuário não encontrado');
            }

            // Garantir que o cliente existe nos gateways (se não existir)
            if (!user.asaasCustomerId) {
                await this.ensureCustomerExists(user);
            }

            // 2. Processar pagamento com retentativa transparente
            const paymentData: CreatePaymentDto = {
                ...createPaymentDto,
                customerId: user.asaasCustomerId || user.cpfCnpj || user.id,
                externalReference: `BaaS_${Date.now()}_${user.id}`,
            };

            const result = await this.gatewayManager.processPayment(paymentData, {
                maxRetries: 3, // Tentar até 3 gateways
            });

            // 3. Salvar transação no banco
            const transaction = await this.saveTransactionWithAttempts(result, user.id, paymentData);

            // 4. Retornar resultado para o cliente
            return {
                id: transaction.id,
                success: result.success,
                status: result.success ? 'PENDING' : 'FAILED',
                paymentMethod: createPaymentDto.billingType,
                amount: createPaymentDto.value,
                gateway: result.finalGateway,
                attempts: result.totalAttempts,
                processingTime: result.processingTime,

                // Dados específicos do pagamento (se aprovado)
                ...(result.success && {
                    asaasPaymentId: result.gatewayPaymentId,
                    pixQrCode: result.pixQrCode,
                    pixCopyPaste: result.pixCopyPaste,
                    boletoBarCode: result.boletoBarCode,
                    bankSlipUrl: result.bankSlipUrl,
                    creditCardTransactionId: result.creditCardTransactionId,
                }),

                // Informações de debug (se falhou)
                ...((!result.success) && {
                    error: result.error,
                    attemptDetails: result.attempts,
                }),
            };

        } catch (error) {
            this.logger.error('Erro no processamento de pagamento:', error);
            throw error;
        }
    }

    /**
     * Listar pagamentos de um usuário com informações de gateway
     */
    async listPayments(userId: string) {
        const transactions = await this.prisma.transaction.findMany({
            where: { userId },
            include: {
                paymentAttempts: {
                    orderBy: { attemptedAt: 'desc' },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        return transactions.map(transaction => ({
            id: transaction.id,
            amount: transaction.amount,
            status: transaction.status,
            paymentMethod: transaction.paymentMethod,
            gateway: transaction.primaryGateway,
            attempts: transaction.attemptCount,
            processingTime: transaction.processingTime,
            createdAt: transaction.createdAt,
            paidAt: transaction.paymentDate,

            // Detalhes das tentativas
            attemptHistory: transaction.paymentAttempts.map(attempt => ({
                gateway: attempt.gateway,
                attemptNumber: attempt.attemptNumber,
                success: attempt.success,
                error: attempt.errorMessage,
                responseTime: attempt.responseTime,
                attemptedAt: attempt.attemptedAt,
            })),
        }));
    }

    /**
     * Obter status de pagamento consultando todos os gateways
     */
    async getPaymentStatus(transactionId: string, userId: string) {
        const transaction = await this.prisma.transaction.findFirst({
            where: { id: transactionId, userId },
            include: { paymentAttempts: true },
        });

        if (!transaction) {
            throw new Error('Transação não encontrada');
        }

        // Consultar status em todos os gateways que tentaram processar
        const gatewayPaymentId = transaction.externalReference?.replace('ASAAS_', '').replace('BaaS_', '');
        if (gatewayPaymentId) {
            const statusResults = await this.gatewayManager.getPaymentStatus(gatewayPaymentId);

            // Atualizar status se mudou
            const successfulResult = statusResults.find(r => r.success && r.status !== transaction.status);
            if (successfulResult) {
                await this.updateTransactionStatus(transaction.id, successfulResult.status as any);
            }
        }

        return {
            id: transaction.id,
            status: transaction.status,
            gateway: transaction.primaryGateway,
            attempts: transaction.attemptCount,
            lastChecked: new Date(),
        };
    }

    /**
     * Processar webhook de qualquer gateway
     */
    async processWebhook(webhookData: any, gateway?: string) {
        try {
            // Se gateway não especificado, tentar determinar pela estrutura do webhook
            if (!gateway) {
                gateway = this.detectGatewayFromWebhook(webhookData);
            }

            // Processar webhook pelo gateway específico
            const gatewayService = gateway === 'ASAAS' ? this.asaasGateway : this.mercadoPagoGateway;
            const result = await gatewayService.processWebhook(webhookData);

            if (result.success && result.shouldUpdateTransaction && result.paymentId) {
                // Buscar transação pelo ID do gateway
                const transaction = await this.prisma.transaction.findFirst({
                    where: {
                        OR: [
                            { reference: { contains: result.paymentId } },
                            { externalReference: result.paymentId },
                        ],
                    },
                });

                if (transaction && result.newStatus) {
                    await this.updateTransactionStatus(transaction.id, result.newStatus as any);

                    this.logger.log(`Transação ${transaction.id} atualizada via webhook ${gateway}: ${result.newStatus}`);
                }
            }

            return { success: true };
        } catch (error) {
            this.logger.error('Erro no processamento de webhook:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Obter estatísticas de performance dos gateways
     */
    async getGatewayStatistics(userId?: string) {
        // Estatísticas básicas por gateway
        const stats = await this.prisma.paymentAttempt.groupBy({
            by: ['gateway'],
            _count: { id: true },
            _avg: { responseTime: true },
            where: userId ? {
                transaction: { userId }
            } : undefined,
        });

        // Taxa de sucesso por gateway
        const successStats = await this.prisma.paymentAttempt.groupBy({
            by: ['gateway', 'success'],
            _count: { id: true },
            where: userId ? {
                transaction: { userId }
            } : undefined,
        });

        // Combinar estatísticas
        const gatewayStats = stats.map(stat => {
            const successCount = successStats.find(s =>
                s.gateway === stat.gateway && s.success === true
            )?._count.id || 0;

            const totalCount = stat._count.id;
            const successRate = totalCount > 0 ? (successCount / totalCount) * 100 : 0;

            return {
                gateway: stat.gateway,
                totalAttempts: totalCount,
                successfulAttempts: successCount,
                successRate: Math.round(successRate * 100) / 100,
                averageResponseTime: Math.round(stat._avg.responseTime || 0),
            };
        });

        return {
            gateways: gatewayStats,
            healthStatus: await this.gatewayManager.healthCheck(),
            registeredGateways: this.gatewayManager.getRegisteredGateways(),
        };
    }

    /**
     * Garantir que cliente existe em todos os gateways
     */
    private async ensureCustomerExists(user: any) {
        const customerData: CreateCustomerDto = {
            name: `${user.firstName} ${user.lastName}`,
            email: user.email,
            cpfCnpj: user.cpfCnpj || '00000000000',
            phone: user.phoneNumber,
        };

        const results = await this.gatewayManager.createCustomer(customerData);

        // Atualizar ID do cliente no Asaas (gateway principal)
        if (results.ASAAS?.success) {
            await this.prisma.user.update({
                where: { id: user.id },
                data: { asaasCustomerId: results.ASAAS.gatewayCustomerId },
            });
        }
    }

    /**
     * Salvar transação com histórico de tentativas
     */
    private async saveTransactionWithAttempts(result: PaymentResult, userId: string, paymentData: CreatePaymentDto) {
        return await this.prisma.$transaction(async (tx) => {
            // Criar transação
            const transaction = await tx.transaction.create({
                data: {
                    amount: paymentData.value,
                    currency: 'BRL',
                    description: paymentData.description || `Pagamento ${paymentData.billingType}`,
                    reference: result.paymentId,
                    status: result.success ? 'PENDING' as any : 'FAILED' as any,
                    transactionType: this.mapBillingTypeToTransactionType(paymentData.billingType),
                    userId,
                    externalReference: result.gatewayPaymentId,
                    paymentMethod: paymentData.billingType,
                    dueDate: new Date(paymentData.dueDate),
                    primaryGateway: result.finalGateway as any,
                    attemptCount: result.totalAttempts,
                    processingTime: result.processingTime,
                    lastAttemptAt: new Date(),
                },
            });

            // Criar registros de tentativas
            for (const attempt of result.attempts) {
                await tx.paymentAttempt.create({
                    data: {
                        transactionId: transaction.id,
                        gateway: attempt.gateway as any,
                        attemptNumber: attempt.attemptNumber,
                        success: attempt.success,
                        errorType: attempt.errorType,
                        errorMessage: attempt.error,
                        responseTime: attempt.responseTime,
                        attemptedAt: attempt.timestamp,
                    },
                });
            }

            return transaction;
        });
    }

    /**
     * Atualizar status da transação
     */
    private async updateTransactionStatus(transactionId: string, newStatus: any) {
        await this.prisma.transaction.update({
            where: { id: transactionId },
            data: {
                status: newStatus,
                updatedAt: new Date(),
                ...(newStatus === 'COMPLETED' && {
                    paymentDate: new Date(),
                    processedAt: new Date(),
                }),
            },
        });
    }

    /**
     * Detectar gateway pelo formato do webhook
     */
    private detectGatewayFromWebhook(webhookData: any): string {
        // Asaas tem estrutura { event, payment }
        if (webhookData.event && webhookData.payment) {
            return 'ASAAS';
        }

        // Mercado Pago tem estrutura { type, data }
        if (webhookData.type && webhookData.data) {
            return 'MERCADO_PAGO';
        }

        return 'UNKNOWN';
    }

    /**
     * Mapear tipo de cobrança para tipo de transação
     */
    private mapBillingTypeToTransactionType(billingType: string) {
        const { TransactionType } = require('@prisma/client');
        
        const typeMap: { [key: string]: any } = {
            'PIX': TransactionType.PIX_PAYMENT,
            'BOLETO': TransactionType.BOLETO_PAYMENT,
            'CREDIT_CARD': TransactionType.CREDIT_CARD_PAYMENT,
            'DEBIT_CARD': TransactionType.DEBIT_CARD_PAYMENT,
        };

        return typeMap[billingType] || TransactionType.PAYMENT;
    }
}