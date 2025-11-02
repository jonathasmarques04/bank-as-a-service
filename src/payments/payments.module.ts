import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentsServiceV2 } from './payments-v2.service';
import { AsaasApiService } from './services/asaas-api.service';
import { CommonModule } from '../common/common.module';

// Novos services para retentativa transparente
import { PaymentGatewayManager } from './services/payment-gateway-manager.service';
import { AsaasGatewayService } from './gateways/asaas-gateway.service';
import { MercadoPagoGatewayService } from './gateways/mercadopago-gateway.service';

@Module({
  imports: [
    ConfigModule,
    CommonModule,
  ],
  controllers: [PaymentsController],
  providers: [
    // Services originais
    PaymentsService,
    AsaasApiService,
    
    // Novo sistema de retentativa transparente (V2)
    PaymentsServiceV2,
    PaymentGatewayManager,
    AsaasGatewayService,
    MercadoPagoGatewayService,
  ],
  exports: [
    PaymentsService,
    AsaasApiService,
  ],
})
export class PaymentsModule {}