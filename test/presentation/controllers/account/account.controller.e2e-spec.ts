import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AccountController } from '@presentation/controllers/account.controller';
import { AddAccountUseCase } from '@domain/usecases/add-account.usecase';
import { ListAccountsUseCase } from '@domain/usecases/list-accounts.usecase';
import { UpdateAccountUseCase } from '@domain/usecases/update-account.usecase';
import { DeleteAccountUseCase } from '@domain/usecases/delete-account.usecase';
import { AccountType } from '@domain/models/account.model';
import { JwtAuthGuard } from '@presentation/guards/jwt-auth.guard';

describe('AccountController (e2e)', () => {
  let app: INestApplication;
  let addAccount: jest.Mocked<AddAccountUseCase>;
  let listAccounts: jest.Mocked<ListAccountsUseCase>;
  let updateAccount: jest.Mocked<UpdateAccountUseCase>;
  let deleteAccount: jest.Mocked<DeleteAccountUseCase>;

  const userId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
  const authToken = 'test-jwt-token';
  const accountId = 'b1b2c3d4-e5f6-7890-abcd-ef1234567890';

  const account = {
    id: accountId,
    userId,
    name: 'Nubank',
    type: AccountType.CREDIT_CARD,
    closingDay: 3,
    dueDay: 10,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };

  const serializedAccount = {
    ...account,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  };

  const providers = () => [
    { provide: 'AddAccountUseCase', useValue: addAccount },
    { provide: 'ListAccountsUseCase', useValue: listAccounts },
    { provide: 'UpdateAccountUseCase', useValue: updateAccount },
    { provide: 'DeleteAccountUseCase', useValue: deleteAccount },
  ];

  beforeAll(async () => {
    addAccount = { execute: jest.fn() };
    listAccounts = { execute: jest.fn() };
    updateAccount = { execute: jest.fn() };
    deleteAccount = { execute: jest.fn() };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AccountController],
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
        controllers: [AccountController],
        providers: providers(),
      }).compile();
      const unguardedApp = moduleFixture.createNestApplication();
      await unguardedApp.init();

      const response = await request(unguardedApp.getHttpServer()).get(
        '/accounts',
      );

      expect(response.status).toBeGreaterThanOrEqual(401);
      expect(listAccounts.execute).not.toHaveBeenCalled();
      await unguardedApp.close();
    });
  });

  describe('GET /accounts', () => {
    it('should list accounts for the authenticated user', async () => {
      listAccounts.execute.mockResolvedValue([account]);

      const response = await request(app.getHttpServer())
        .get('/accounts')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([serializedAccount]);
      expect(listAccounts.execute).toHaveBeenCalledWith({ userId });
    });
  });

  describe('POST /accounts', () => {
    it('should create an account', async () => {
      addAccount.execute.mockResolvedValue(account);

      const response = await request(app.getHttpServer())
        .post('/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Nubank', closingDay: 3, dueDay: 10 });

      expect(response.status).toBe(201);
      expect(response.body).toEqual(serializedAccount);
      expect(addAccount.execute).toHaveBeenCalledWith({
        userId,
        name: 'Nubank',
        closingDay: 3,
        dueDay: 10,
      });
    });

    it('should return 400 when the body is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: '', closingDay: 29, dueDay: 0 });

      expect(response.status).toBe(400);
      expect(addAccount.execute).not.toHaveBeenCalled();
    });

    it('should return 404 when the user does not exist', async () => {
      addAccount.execute.mockRejectedValue(new Error('User not found'));

      const response = await request(app.getHttpServer())
        .post('/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Nubank', closingDay: 3, dueDay: 10 });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('User not found');
    });

    it('should return 400 when the account name already exists', async () => {
      addAccount.execute.mockRejectedValue(
        new Error('Account name already exists for this user'),
      );

      const response = await request(app.getHttpServer())
        .post('/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Nubank', closingDay: 3, dueDay: 10 });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        'Account name already exists for this user',
      );
    });

    it('should return 400 when the use case fails without a message', async () => {
      addAccount.execute.mockRejectedValue(new Error(''));

      const response = await request(app.getHttpServer())
        .post('/accounts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Nubank', closingDay: 3, dueDay: 10 });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Failed to process account');
    });
  });

  describe('PUT /accounts/:id', () => {
    it('should update an account', async () => {
      updateAccount.execute.mockResolvedValue({ ...account, name: 'Inter' });

      const response = await request(app.getHttpServer())
        .put(`/accounts/${accountId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Inter' });

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Inter');
      expect(updateAccount.execute).toHaveBeenCalledWith({
        id: accountId,
        userId,
        name: 'Inter',
        closingDay: undefined,
        dueDay: undefined,
      });
    });

    it('should return 400 when a day is out of range', async () => {
      const response = await request(app.getHttpServer())
        .put(`/accounts/${accountId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ closingDay: 99 });

      expect(response.status).toBe(400);
      expect(updateAccount.execute).not.toHaveBeenCalled();
    });

    it('should return 404 when the account does not exist', async () => {
      updateAccount.execute.mockRejectedValue(new Error('Account not found'));

      const response = await request(app.getHttpServer())
        .put(`/accounts/${accountId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Inter' });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Account not found');
    });
  });

  describe('DELETE /accounts/:id', () => {
    it('should delete an account', async () => {
      const deletedAt = new Date('2026-02-01T00:00:00.000Z');
      deleteAccount.execute.mockResolvedValue({ deletedAt });

      const response = await request(app.getHttpServer())
        .delete(`/accounts/${accountId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ deletedAt: deletedAt.toISOString() });
      expect(deleteAccount.execute).toHaveBeenCalledWith({
        id: accountId,
        userId,
      });
    });

    it('should return 400 when the account has purchases', async () => {
      deleteAccount.execute.mockRejectedValue(
        new Error('Cannot delete account with existing purchases'),
      );

      const response = await request(app.getHttpServer())
        .delete(`/accounts/${accountId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
      expect(response.body.message).toBe(
        'Cannot delete account with existing purchases',
      );
    });

    it('should return 404 when the account does not exist', async () => {
      deleteAccount.execute.mockRejectedValue(new Error('Account not found'));

      const response = await request(app.getHttpServer())
        .delete(`/accounts/${accountId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Account not found');
    });
  });
});
