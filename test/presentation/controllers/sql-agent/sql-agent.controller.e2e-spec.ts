import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { SqlAgentController } from '@presentation/controllers/sql-agent.controller';
import { OrchestrateSqlAnswer } from '@domain/usecases/orchestrate-sql-answer';
import { JwtAuthGuard } from '@presentation/guards/jwt-auth.guard';

describe('SqlAgentController (e2e)', () => {
  let app: INestApplication;
  let orchestrate: jest.Mocked<OrchestrateSqlAnswer>;

  const userId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

  const providers = () => [
    { provide: 'OrchestrateSqlAnswerUseCase', useValue: orchestrate },
  ];

  beforeAll(async () => {
    orchestrate = { execute: jest.fn() };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [SqlAgentController],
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

  it('should deny access when the jwt guard is not bypassed', async () => {
    const moduleFixture = await Test.createTestingModule({
      controllers: [SqlAgentController],
      providers: providers(),
    }).compile();
    const unguardedApp = moduleFixture.createNestApplication();
    await unguardedApp.init();

    const response = await request(unguardedApp.getHttpServer())
      .post('/ai/sql')
      .send({ question: 'quanto gastei no mercado?' });

    expect(response.status).toBeGreaterThanOrEqual(401);
    expect(orchestrate.execute).not.toHaveBeenCalled();
    await unguardedApp.close();
  });

  it('should answer a question for the authenticated user', async () => {
    orchestrate.execute.mockResolvedValue({
      approvedQuery: { sql: 'SELECT 1', params: [] },
      rows: [{ total: 10 }],
      answer: 'Você gastou 10.',
    } as any);

    const response = await request(app.getHttpServer())
      .post('/ai/sql')
      .set('Authorization', 'Bearer test-jwt-token')
      .send({ question: 'quanto gastei no mercado?' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      sql: 'SELECT 1',
      rows: [{ total: 10 }],
      answer: 'Você gastou 10.',
    });
    expect(orchestrate.execute).toHaveBeenCalledWith({
      userId,
      question: 'quanto gastei no mercado?',
    });
  });

  it('should return 400 when the question is too short', async () => {
    const response = await request(app.getHttpServer())
      .post('/ai/sql')
      .set('Authorization', 'Bearer test-jwt-token')
      .send({ question: 'ab' });

    expect(response.status).toBe(400);
    expect(orchestrate.execute).not.toHaveBeenCalled();
  });

  it('should return 400 when the agent fails', async () => {
    orchestrate.execute.mockRejectedValue(new Error('Pergunta inválida'));

    const response = await request(app.getHttpServer())
      .post('/ai/sql')
      .set('Authorization', 'Bearer test-jwt-token')
      .send({ question: 'quanto gastei no mercado?' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Pergunta inválida');
  });
});
