import { Injectable } from '@nestjs/common';
import { PrismaService } from './common/database/prisma.service';

@Injectable()
export class AppService {
  constructor(private prisma: PrismaService) {}

  getHello(): string {
    return 'BaaS Platform - Bank as a Service API is running!';
  }

  getApiInfo(): object {
    return {
      name: 'BaaS Platform',
      description: 'Bank as a Service - Financial Services Integration API',
      version: '0.0.1',
      status: 'active',
      database: 'Prisma ORM with PostgreSQL',
      services: [
        'Banking API Integration',
        'Account Management',
        'Transaction Processing',
        'Payment Services',
        'Financial Data Aggregation',
        'User Management',
        'Bank Integration Logging'
      ]
    };
  }

  async getDatabaseStatus(): Promise<object> {
    try {
      // Test database connection
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'connected',
        orm: 'Prisma',
        database: 'PostgreSQL'
      };
    } catch (error) {
      return {
        status: 'disconnected',
        error: error.message
      };
    }
  }
}