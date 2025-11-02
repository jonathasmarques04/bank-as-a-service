import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { AsaasCustomer, AsaasPayment, AsaasPixQrCode, AsaasCreditCardPayment } from '../entities/asaas.entity';

@Injectable()
export class AsaasApiService {
  private readonly logger = new Logger(AsaasApiService.name);
  private readonly httpClient: AxiosInstance;
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(private configService: ConfigService) {
    this.baseUrl = process.env.ASAAS_BASE_URL_DEV || 'https://api-sandbox.asaas.com/v3';
    this.apiKey = process.env.ASAAS_DEV_TOKEN || '';

    if (!this.apiKey) {
      throw new Error('Asaas API key is required. Please set ASAAS_DEV_TOKEN environment variable.');
    }

    this.httpClient = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'access_token': this.apiKey,
        'Content-Type': 'application/json',
      },
      timeout: 30000, // 30 segundos
    });

    // Interceptor para logs
    this.httpClient.interceptors.request.use(
      (config) => {
        this.logger.debug(`Making request to: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        this.logger.error('Request error:', error);
        return Promise.reject(error);
      },
    );

    this.httpClient.interceptors.response.use(
      (response) => {
        this.logger.debug(`Response received: ${response.status} ${response.statusText}`);
        return response;
      },
      (error) => {
        this.logger.error('Response error:', error.response?.data || error.message);
        return Promise.reject(error);
      },
    );
  }

  // ===== CLIENTES =====

  async createCustomer(customerData: AsaasCustomer): Promise<AsaasCustomer> {
    try {
      const response: AxiosResponse<AsaasCustomer> = await this.httpClient.post('/customers', customerData);
      this.logger.log(`Customer created successfully: ${response.data.id}`);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to create customer:', error);
      throw new Error(`Failed to create customer: ${error.response?.data?.message || error.message}`);
    }
  }

  async getCustomer(customerId: string): Promise<AsaasCustomer> {
    try {
      const response: AxiosResponse<AsaasCustomer> = await this.httpClient.get(`/customers/${customerId}`);
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to get customer ${customerId}:`, error);
      throw new Error(`Failed to get customer: ${error.response?.data?.message || error.message}`);
    }
  }

  async listCustomers(limit: number = 20, offset: number = 0): Promise<{ data: AsaasCustomer[]; hasMore: boolean }> {
    try {
      const response = await this.httpClient.get('/customers', {
        params: { limit, offset }
      });
      return response.data;
    } catch (error) {
      this.logger.error('Failed to list customers:', error);
      throw new Error(`Failed to list customers: ${error.response?.data?.message || error.message}`);
    }
  }

  async updateCustomer(customerId: string, customerData: Partial<AsaasCustomer>): Promise<AsaasCustomer> {
    try {
      const response: AxiosResponse<AsaasCustomer> = await this.httpClient.put(`/customers/${customerId}`, customerData);
      this.logger.log(`Customer updated successfully: ${customerId}`);
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to update customer ${customerId}:`, error);
      throw new Error(`Failed to update customer: ${error.response?.data?.message || error.message}`);
    }
  }

  // ===== COBRANÇAS =====

  async createPayment(paymentData: AsaasPayment): Promise<AsaasPayment> {
    try {
      const response: AxiosResponse<AsaasPayment> = await this.httpClient.post('/payments', paymentData);
      this.logger.log(`Payment created successfully: ${response.data.id}`);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to create payment:', error);
      throw new Error(`Failed to create payment: ${error.response?.data?.message || error.message}`);
    }
  }

  async createCreditCardPayment(paymentData: AsaasPayment & AsaasCreditCardPayment): Promise<AsaasPayment> {
    try {
      const response: AxiosResponse<AsaasPayment> = await this.httpClient.post('/payments', paymentData);
      this.logger.log(`Credit card payment created successfully: ${response.data.id}`);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to create credit card payment:', error);
      throw new Error(`Failed to create credit card payment: ${error.response?.data?.message || error.message}`);
    }
  }

  async getPayment(paymentId: string): Promise<AsaasPayment> {
    try {
      const response: AxiosResponse<AsaasPayment> = await this.httpClient.get(`/payments/${paymentId}`);
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to get payment ${paymentId}:`, error);
      throw new Error(`Failed to get payment: ${error.response?.data?.message || error.message}`);
    }
  }

  async listPayments(customerId?: string, limit: number = 20, offset: number = 0): Promise<{ data: AsaasPayment[]; hasMore: boolean }> {
    try {
      const params: any = { limit, offset };
      if (customerId) {
        params.customer = customerId;
      }

      const response = await this.httpClient.get('/payments', { params });
      return response.data;
    } catch (error) {
      this.logger.error('Failed to list payments:', error);
      throw new Error(`Failed to list payments: ${error.response?.data?.message || error.message}`);
    }
  }

  // ===== PIX =====

  async getPixQrCode(paymentId: string): Promise<AsaasPixQrCode> {
    try {
      const response: AxiosResponse<AsaasPixQrCode> = await this.httpClient.get(`/payments/${paymentId}/pixQrCode`);
      this.logger.log(`PIX QR Code generated for payment: ${paymentId}`);
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to get PIX QR Code for payment ${paymentId}:`, error);
      throw new Error(`Failed to get PIX QR Code: ${error.response?.data?.message || error.message}`);
    }
  }

  // ===== WEBHOOK VALIDATION =====

  async validateWebhook(payload: any): Promise<boolean> {
    // Aqui você pode implementar validação adicional do webhook
    // Por exemplo, verificar assinatura, IP de origem, etc.
    return true;
  }

  // ===== UTILITY METHODS =====

  async checkApiConnection(): Promise<boolean> {
    try {
      await this.httpClient.get('/customers', { params: { limit: 1 } });
      this.logger.log('Asaas API connection successful');
      return true;
    } catch (error) {
      this.logger.error('Asaas API connection failed:', error);
      return false;
    }
  }
}