import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AuthController } from '@presentation/controllers/auth.controller';
import { RegisterUserUseCase } from '@domain/usecases/register-user.usecase';
import { LoginUserUseCase } from '@domain/usecases/login-user.usecase';
import { RefreshTokenUseCase } from '@domain/usecases/refresh-token.usecase';
import { VerifyEmailUseCase } from '@domain/usecases/verify-email.usecase';
import { ResendVerificationEmailUseCase } from '@domain/usecases/resend-verification-email.usecase';
import { RequestPasswordResetUseCase } from '@domain/usecases/request-password-reset.usecase';
import { ResetPasswordUseCase } from '@domain/usecases/reset-password.usecase';
import { LoggerSpy } from '../../../infra/mocks/logging/logger.spy';
import { MetricsSpy } from '../../../infra/mocks/metrics/metrics.spy';

describe('AuthController (e2e)', () => {
  let app: INestApplication;
  let registerUser: jest.Mocked<RegisterUserUseCase>;
  let loginUser: jest.Mocked<LoginUserUseCase>;
  let refreshToken: jest.Mocked<RefreshTokenUseCase>;
  let verifyEmail: jest.Mocked<VerifyEmailUseCase>;
  let resendVerification: jest.Mocked<ResendVerificationEmailUseCase>;
  let requestPasswordReset: jest.Mocked<RequestPasswordResetUseCase>;
  let resetPassword: jest.Mocked<ResetPasswordUseCase>;

  const createdAt = new Date('2026-01-01T00:00:00.000Z');
  const updatedAt = new Date('2026-01-02T00:00:00.000Z');

  beforeAll(async () => {
    registerUser = { execute: jest.fn() };
    loginUser = { execute: jest.fn() };
    refreshToken = { execute: jest.fn() };
    verifyEmail = { execute: jest.fn() };
    resendVerification = { execute: jest.fn() };
    requestPasswordReset = { execute: jest.fn() };
    resetPassword = { execute: jest.fn() };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: 'RegisterUserUseCase', useValue: registerUser },
        { provide: 'LoginUserUseCase', useValue: loginUser },
        { provide: 'RefreshTokenUseCase', useValue: refreshToken },
        { provide: 'VerifyEmailUseCase', useValue: verifyEmail },
        {
          provide: 'ResendVerificationEmailUseCase',
          useValue: resendVerification,
        },
        {
          provide: 'RequestPasswordResetUseCase',
          useValue: requestPasswordReset,
        },
        { provide: 'ResetPasswordUseCase', useValue: resetPassword },
        { provide: 'Logger', useValue: new LoggerSpy() },
        { provide: 'Metrics', useValue: new MetricsSpy() },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /auth/register', () => {
    it('should register a user', async () => {
      registerUser.execute.mockResolvedValue({
        user: {
          id: 'user-id',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt,
          updatedAt,
          emailVerified: false,
        },
        message: 'Registration successful',
      });

      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
        });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: 'user-id',
        name: 'John Doe',
        email: 'john@example.com',
        createdAt: createdAt.toISOString(),
        updatedAt: updatedAt.toISOString(),
        emailVerified: false,
        message: 'Registration successful',
      });
    });

    it('should return 400 when the email is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'not-an-email',
          password: 'password123',
        });

      expect(response.status).toBe(400);
      expect(registerUser.execute).not.toHaveBeenCalled();
    });

    it('should return 400 when the user already exists', async () => {
      registerUser.execute.mockRejectedValue(new Error('User already exists'));

      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('User already exists');
    });
  });

  describe('POST /auth/login', () => {
    it('should login and forward the client ip', async () => {
      loginUser.execute.mockResolvedValue({
        user: {
          id: 'user-id',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt,
          updatedAt,
        },
        tokens: {
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
        },
      });

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .set('x-forwarded-for', '203.0.113.10, 10.0.0.1')
        .send({ email: 'john@example.com', password: 'password123' });

      expect(response.status).toBe(200);
      expect(response.body.tokens).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        expiresIn: 900,
      });
      expect(loginUser.execute).toHaveBeenCalledWith({
        email: 'john@example.com',
        password: 'password123',
        ipAddress: '203.0.113.10',
      });
    });

    it('should return 401 when the email is not verified', async () => {
      loginUser.execute.mockRejectedValue(new Error('Email not verified'));

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'john@example.com', password: 'password123' });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Email not verified');
    });

    it('should return 401 with the remaining delay when login is rate limited', async () => {
      const error = new Error('Too many attempts');
      (error as Error & { remainingDelayMs: number }).remainingDelayMs = 2500;
      loginUser.execute.mockRejectedValue(error);

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'john@example.com', password: 'password123' });

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({
        message: 'Too many attempts, please try again later',
        remainingDelaySeconds: 3,
      });
    });

    it('should return 401 for invalid credentials', async () => {
      loginUser.execute.mockRejectedValue(new Error('bad password'));

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'john@example.com', password: 'password123' });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Invalid credentials');
    });
  });

  describe('POST /auth/verify-email', () => {
    it('should verify an email', async () => {
      verifyEmail.execute.mockResolvedValue({
        success: true,
        message: 'E-mail verificado com sucesso!',
      });

      const response = await request(app.getHttpServer())
        .post('/auth/verify-email')
        .send({ token: 'valid-token' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: 'E-mail verificado com sucesso!',
      });
    });

    it('should return 400 when the token is invalid', async () => {
      verifyEmail.execute.mockRejectedValue(new Error('Invalid token'));

      const response = await request(app.getHttpServer())
        .post('/auth/verify-email')
        .send({ token: 'bad' });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Invalid token');
    });
  });

  describe('POST /auth/resend-verification', () => {
    it('should resend the verification email', async () => {
      resendVerification.execute.mockResolvedValue({
        success: true,
        message: 'sent',
      });

      const response = await request(app.getHttpServer())
        .post('/auth/resend-verification')
        .send({ email: 'john@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('sent');
    });

    it('should return 400 when resend fails', async () => {
      resendVerification.execute.mockRejectedValue(new Error('smtp down'));

      const response = await request(app.getHttpServer())
        .post('/auth/resend-verification')
        .send({ email: 'john@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Failed to resend verification email');
    });
  });

  describe('POST /auth/refresh', () => {
    it('should refresh the access token', async () => {
      refreshToken.execute.mockResolvedValue({
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
      });

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'valid-refresh' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        accessToken: 'new-access',
        expiresIn: 900,
      });
    });

    it('should return 401 when the refresh token is invalid', async () => {
      refreshToken.execute.mockRejectedValue(new Error('expired'));

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'expired-token' });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Invalid refresh token');
    });
  });

  describe('POST /auth/forgot-password', () => {
    it('should request a password reset', async () => {
      requestPasswordReset.execute.mockResolvedValue({
        success: true,
        message: 'sent',
      });

      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'john@example.com' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true, message: 'sent' });
    });

    it('should return 400 when the email is not verified', async () => {
      requestPasswordReset.execute.mockRejectedValue(
        new Error('Email not verified'),
      );

      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'john@example.com' });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Email not verified');
    });

    it('should return 400 when the email format is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'not-an-email' });

      expect(response.status).toBe(400);
      expect(requestPasswordReset.execute).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/reset-password', () => {
    it('should reset the password', async () => {
      resetPassword.execute.mockResolvedValue({
        success: true,
        message: 'ok',
      });

      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token: 'valid-token', newPassword: 'password123' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true, message: 'ok' });
    });

    it('should return 400 when the new password is too short', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token: 'valid-token', newPassword: '123' });

      expect(response.status).toBe(400);
      expect(resetPassword.execute).not.toHaveBeenCalled();
    });

    it('should return 400 when the reset token is invalid', async () => {
      resetPassword.execute.mockRejectedValue(new Error('Invalid token'));

      const response = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token: 'bad-token', newPassword: 'password123' });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Invalid token');
    });
  });
});
