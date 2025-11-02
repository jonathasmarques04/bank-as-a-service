import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './common/database/prisma.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: PrismaService,
          useValue: {
            $connect: jest.fn(),
            $disconnect: jest.fn(),
          },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return BaaS platform message', () => {
      expect(appController.getHello()).toBe('BaaS Platform - Bank as a Service API is running!');
    });

    it('should return API info', () => {
      const result = appController.getApiInfo();
      expect(result).toHaveProperty('name', 'BaaS Platform');
      expect(result).toHaveProperty('description', 'Bank as a Service - Financial Services Integration API');
    });

    it('should return health status', () => {
      const result = appController.getHealth();
      expect(result).toHaveProperty('status', 'OK');
      expect(result).toHaveProperty('service', 'BaaS Platform');
    });
  });
});