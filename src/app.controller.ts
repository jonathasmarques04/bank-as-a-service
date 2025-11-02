import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './auth/decorators/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @Get('api-info')
  getApiInfo(): object {
    return this.appService.getApiInfo();
  }

  @Public()
  @Get('health')
  getHealth(): object {
    return {
      status: 'OK',
      timestamp: new Date().toISOString(),
      service: 'BaaS Platform',
      uptime: process.uptime()
    };
  }

  @Public()
  @Get('database')
  async getDatabaseStatus(): Promise<object> {
    return this.appService.getDatabaseStatus();
  }
}