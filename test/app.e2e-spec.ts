import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('BaaS Platform - Bank as a Service API is running!');
  });

  it('/api-info (GET)', () => {
    return request(app.getHttpServer())
      .get('/api-info')
      .expect(200)
      .expect((res) => {
        expect(res.body.name).toBe('BaaS Platform');
        expect(res.body.description).toBe('Bank as a Service - Financial Services Integration API');
      });
  });

  it('/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('OK');
        expect(res.body.service).toBe('BaaS Platform');
      });
  });
});