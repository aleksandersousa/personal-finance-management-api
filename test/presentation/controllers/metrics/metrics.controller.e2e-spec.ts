import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { MetricsController } from '@presentation/controllers/metrics.controller';
import { FinancialMetricsService } from '@infra/metrics/financial-metrics.service';

describe('MetricsController (e2e)', () => {
  let app: INestApplication;
  let metrics: { getMetrics: jest.Mock };

  beforeAll(async () => {
    metrics = { getMetrics: jest.fn() };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [MetricsController],
      providers: [{ provide: FinancialMetricsService, useValue: metrics }],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should return prometheus metrics as plain text', async () => {
    metrics.getMetrics.mockResolvedValue('http_requests_total 1\n');

    const response = await request(app.getHttpServer()).get('/metrics');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.text).toBe('http_requests_total 1\n');
  });

  it('should return 500 when metrics cannot be collected', async () => {
    metrics.getMetrics.mockRejectedValue(new Error('collector down'));

    const response = await request(app.getHttpServer()).get('/metrics');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: 'Failed to retrieve metrics',
      message: 'collector down',
    });
  });
});
