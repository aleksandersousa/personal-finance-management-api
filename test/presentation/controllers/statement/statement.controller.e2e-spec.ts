import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { StatementController } from '@presentation/controllers/statement.controller';
import { GetStatementUseCase } from '@domain/usecases/get-statement.usecase';
import { ToggleStatementPaymentStatusUseCase } from '@domain/usecases/toggle-statement-payment-status.usecase';
import { StatementStatus } from '@domain/models/statement.model';
import { JwtAuthGuard } from '@presentation/guards/jwt-auth.guard';

describe('StatementController (e2e)', () => {
  let app: INestApplication;
  let getStatement: jest.Mocked<GetStatementUseCase>;
  let togglePayment: jest.Mocked<ToggleStatementPaymentStatusUseCase>;

  const userId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
  const authToken = 'test-jwt-token';
  const statementId = 'c1b2c3d4-e5f6-7890-abcd-ef1234567890';

  const statement = {
    id: statementId,
    accountId: 'account-1',
    accountName: 'Nubank',
    userId,
    periodStart: new Date('2026-03-04T00:00:00.000Z'),
    periodEnd: new Date('2026-04-03T00:00:00.000Z'),
    dueDate: new Date('2026-04-10T00:00:00.000Z'),
    status: StatementStatus.OPEN,
    paidAt: null,
    amount: 150.5,
    entries: [
      {
        id: 'entry-1',
        description: 'Market',
        amount: 150.5,
        issueDate: new Date('2026-03-10T00:00:00.000Z'),
        categoryId: 'category-1',
        categoryName: 'Food',
        categoryColor: '#FF0000',
        installmentNumber: 2,
        installmentCount: 12,
        isPaid: false,
      },
    ],
    createdAt: new Date('2026-03-04T00:00:00.000Z'),
    updatedAt: new Date('2026-03-04T00:00:00.000Z'),
  };

  const providers = () => [
    { provide: 'GetStatementUseCase', useValue: getStatement },
    {
      provide: 'ToggleStatementPaymentStatusUseCase',
      useValue: togglePayment,
    },
  ];

  beforeAll(async () => {
    getStatement = { execute: jest.fn() };
    togglePayment = { execute: jest.fn() };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [StatementController],
      providers: providers(),
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: jest.fn().mockImplementation(context => {
          const http = context.switchToHttp().getRequest();
          http.user = { id: userId, email: 'test@example.com' };
          return true;
        }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Authentication', () => {
    it('should deny access when the jwt guard is not bypassed', async () => {
      const moduleFixture = await Test.createTestingModule({
        controllers: [StatementController],
        providers: providers(),
      }).compile();
      const unguardedApp = moduleFixture.createNestApplication();
      await unguardedApp.init();

      const response = await request(unguardedApp.getHttpServer()).get(
        `/statements/${statementId}`,
      );

      expect(response.status).toBeGreaterThanOrEqual(401);
      expect(getStatement.execute).not.toHaveBeenCalled();
      await unguardedApp.close();
    });
  });

  describe('GET /statements/:id', () => {
    it('should return the statement with purchases', async () => {
      getStatement.execute.mockResolvedValue(statement);

      const response = await request(app.getHttpServer())
        .get(`/statements/${statementId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(statementId);
      expect(response.body.amount).toBe(150.5);
      expect(response.body.entries).toHaveLength(1);
      expect(response.body.entries[0].installmentNumber).toBe(2);
      expect(response.body.entries[0].installmentCount).toBe(12);
      expect(response.body.entries[0].isPaid).toBe(false);
      expect(response.body.entries[0].issueDate).toBe(
        statement.entries[0].issueDate.toISOString(),
      );
      expect(getStatement.execute).toHaveBeenCalledWith({
        id: statementId,
        userId,
      });
    });

    it('should return 404 when the statement does not exist', async () => {
      getStatement.execute.mockRejectedValue(new Error('Statement not found'));

      const response = await request(app.getHttpServer())
        .get(`/statements/${statementId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Statement not found');
    });

    it('should return 400 when loading the statement fails', async () => {
      getStatement.execute.mockRejectedValue(new Error(''));

      const response = await request(app.getHttpServer())
        .get(`/statements/${statementId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Failed to process statement');
    });
  });

  describe('PATCH /statements/:id/payment-status', () => {
    it('should pay a statement', async () => {
      const paidAt = new Date('2026-04-10T12:00:00.000Z');
      togglePayment.execute.mockResolvedValue({
        statementId,
        isPaid: true,
        paidAt,
      });

      const response = await request(app.getHttpServer())
        .patch(`/statements/${statementId}/payment-status`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ isPaid: true });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        statementId,
        isPaid: true,
        paidAt: paidAt.toISOString(),
      });
      expect(togglePayment.execute).toHaveBeenCalledWith({
        userId,
        statementId,
        isPaid: true,
      });
    });

    it('should return 400 when isPaid is missing', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/statements/${statementId}/payment-status`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(togglePayment.execute).not.toHaveBeenCalled();
    });

    it('should return 404 when the statement does not exist', async () => {
      togglePayment.execute.mockRejectedValue(new Error('Statement not found'));

      const response = await request(app.getHttpServer())
        .patch(`/statements/${statementId}/payment-status`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ isPaid: false });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Statement not found');
    });

    it('should return 404 when the user does not exist', async () => {
      togglePayment.execute.mockRejectedValue(new Error('User not found'));

      const response = await request(app.getHttpServer())
        .patch(`/statements/${statementId}/payment-status`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ isPaid: true });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('User not found');
    });
  });
});
