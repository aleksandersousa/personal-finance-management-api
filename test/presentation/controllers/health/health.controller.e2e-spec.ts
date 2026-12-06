import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { HealthController } from '@presentation/controllers/health.controller';

describe('HealthController (e2e)', () => {
  let app: INestApplication;
  let dataSource: { query: jest.Mock };

  beforeAll(async () => {
    dataSource = { query: jest.fn().mockResolvedValue([{ '?column?': 1 }]) };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: DataSource, useValue: dataSource }],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    dataSource.query.mockResolvedValue([{ '?column?': 1 }]);
    delete process.env.APP_VERSION;
  });

  it('should report a healthy application', async () => {
    const response = await request(app.getHttpServer()).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.database).toBe('connected');
    expect(response.body.version).toBe('1.0.0');
    expect(dataSource.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('should report the configured application version', async () => {
    process.env.APP_VERSION = '2.5.0';

    const response = await request(app.getHttpServer()).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.version).toBe('2.5.0');
  });

  it('should return 503 when the database is down', async () => {
    dataSource.query.mockRejectedValue(new Error('db down'));

    const response = await request(app.getHttpServer()).get('/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('error');
    expect(response.body.database).toBe('disconnected');
  });
});
