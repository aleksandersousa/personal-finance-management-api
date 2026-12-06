import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AuthController } from '@presentation/controllers/auth.controller';
import { RegisterUserUseCase } from '@domain/usecases/register-user.usecase';
import { LoginUserUseCase } from '@domain/usecases/login-user.usecase';
import { RefreshTokenUseCase } from '@domain/usecases/refresh-token.usecase';
import { VerifyEmailUseCase } from '@domain/usecases/verify-email.usecase';
import { ResendVerificationEmailUseCase } from '@domain/usecases/resend-verification-email.usecase';
import { RequestPasswordResetUseCase } from '@domain/usecases/request-password-reset.usecase';
import { ResetPasswordUseCase } from '@domain/usecases/reset-password.usecase';
import {
  RegisterUserDto,
  LoginUserDto,
  RefreshTokenDto,
  VerifyEmailDto,
  ResendVerificationDto,
} from '@presentation/dtos';
import type { Logger } from '@data/protocols';
import { MetricsSpy } from '../../../infra/mocks/metrics/metrics.spy';
import type { Request } from 'express';

describe('AuthController', () => {
  let controller: AuthController;
  let mockRegisterUserUseCase: jest.Mocked<RegisterUserUseCase>;
  let mockLoginUserUseCase: jest.Mocked<LoginUserUseCase>;
  let mockRefreshTokenUseCase: jest.Mocked<RefreshTokenUseCase>;
  let mockVerifyEmailUseCase: jest.Mocked<VerifyEmailUseCase>;
  let mockResendVerificationEmailUseCase: jest.Mocked<ResendVerificationEmailUseCase>;
  let mockRequestPasswordResetUseCase: jest.Mocked<RequestPasswordResetUseCase>;
  let mockResetPasswordUseCase: jest.Mocked<ResetPasswordUseCase>;
  let mockLogger: jest.Mocked<Logger>;
  let metricsSpy: MetricsSpy;

  beforeEach(async () => {
    mockRegisterUserUseCase = {
      execute: jest.fn(),
    };
    mockLoginUserUseCase = {
      execute: jest.fn(),
    };
    mockRefreshTokenUseCase = {
      execute: jest.fn(),
    };
    mockVerifyEmailUseCase = {
      execute: jest.fn(),
    };
    mockResendVerificationEmailUseCase = {
      execute: jest.fn(),
    };
    mockRequestPasswordResetUseCase = {
      execute: jest.fn(),
    };
    mockResetPasswordUseCase = {
      execute: jest.fn(),
    };
    mockLogger = {
      log: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
      verbose: jest.fn(),
      logBusinessEvent: jest.fn(),
      logSecurityEvent: jest.fn(),
      logPerformanceEvent: jest.fn(),
    };
    metricsSpy = new MetricsSpy();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: 'RegisterUserUseCase',
          useValue: mockRegisterUserUseCase,
        },
        {
          provide: 'LoginUserUseCase',
          useValue: mockLoginUserUseCase,
        },
        {
          provide: 'RefreshTokenUseCase',
          useValue: mockRefreshTokenUseCase,
        },
        {
          provide: 'VerifyEmailUseCase',
          useValue: mockVerifyEmailUseCase,
        },
        {
          provide: 'ResendVerificationEmailUseCase',
          useValue: mockResendVerificationEmailUseCase,
        },
        {
          provide: 'RequestPasswordResetUseCase',
          useValue: mockRequestPasswordResetUseCase,
        },
        {
          provide: 'ResetPasswordUseCase',
          useValue: mockResetPasswordUseCase,
        },
        {
          provide: 'Logger',
          useValue: mockLogger,
        },
        {
          provide: 'Metrics',
          useValue: metricsSpy,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const createMockRequest = (): Partial<Request> => ({
    ip: '127.0.0.1',
    headers: {},
    socket: {
      remoteAddress: '127.0.0.1',
    } as any,
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register', () => {
    it('should register a user successfully', async () => {
      const registerDto: RegisterUserDto = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      };

      const mockResponse = {
        user: {
          id: 'user-id',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt: new Date(),
          updatedAt: new Date(),
          emailVerified: false,
        },
        message:
          'Registration successful. Please check your email to verify your account.',
      };

      mockRegisterUserUseCase.execute.mockResolvedValue(mockResponse);

      const result = await controller.register(registerDto);

      expect(result).toEqual({
        id: mockResponse.user.id,
        name: mockResponse.user.name,
        email: mockResponse.user.email,
        createdAt: mockResponse.user.createdAt,
        updatedAt: mockResponse.user.updatedAt,
        emailVerified: mockResponse.user.emailVerified,
        message: mockResponse.message,
      });

      expect(mockRegisterUserUseCase.execute).toHaveBeenCalledWith({
        name: registerDto.name,
        email: registerDto.email,
        password: registerDto.password,
      });
    });

    it('should default emailVerified to false when the use case omits it', async () => {
      const registerDto: RegisterUserDto = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      };
      mockRegisterUserUseCase.execute.mockResolvedValue({
        user: {
          id: 'user-id',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        message: 'Registration successful',
      });

      const result = await controller.register(registerDto);

      expect(result.emailVerified).toBe(false);
    });

    it('should throw BadRequestException when user already exists', async () => {
      const registerDto: RegisterUserDto = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      };

      mockRegisterUserUseCase.execute.mockRejectedValue(
        new Error('User already exists'),
      );

      await expect(controller.register(registerDto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(controller.register(registerDto)).rejects.toThrow(
        'User already exists',
      );
    });

    it('should throw BadRequestException for other registration errors', async () => {
      const registerDto: RegisterUserDto = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      };

      mockRegisterUserUseCase.execute.mockRejectedValue(
        new Error('Some other error'),
      );

      await expect(controller.register(registerDto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(controller.register(registerDto)).rejects.toThrow(
        'User registration failed',
      );
    });
  });

  describe('login', () => {
    it('should login a user successfully', async () => {
      const loginDto: LoginUserDto = {
        email: 'john@example.com',
        password: 'password123',
      };

      const mockResponse = {
        user: {
          id: 'user-id',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        tokens: {
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
        },
      };

      mockLoginUserUseCase.execute.mockResolvedValue(mockResponse);

      const mockRequest = createMockRequest() as Request;
      const result = await controller.login(loginDto, mockRequest);

      expect(result).toEqual({
        user: {
          id: mockResponse.user.id,
          name: mockResponse.user.name,
          email: mockResponse.user.email,
        },
        tokens: {
          accessToken: mockResponse.tokens.accessToken,
          refreshToken: mockResponse.tokens.refreshToken,
          expiresIn: 900,
        },
      });

      expect(mockLoginUserUseCase.execute).toHaveBeenCalledWith({
        email: loginDto.email,
        password: loginDto.password,
        ipAddress: '127.0.0.1',
      });
    });

    it('should throw UnauthorizedException for invalid credentials', async () => {
      const loginDto: LoginUserDto = {
        email: 'john@example.com',
        password: 'wrongpassword',
      };

      mockLoginUserUseCase.execute.mockRejectedValue(
        new Error('Invalid credentials'),
      );

      const mockRequest = createMockRequest() as Request;
      await expect(controller.login(loginDto, mockRequest)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(controller.login(loginDto, mockRequest)).rejects.toThrow(
        'Invalid credentials',
      );
    });

    it('should throw UnauthorizedException when email is not verified', async () => {
      const loginDto: LoginUserDto = {
        email: 'john@example.com',
        password: 'password123',
      };

      mockLoginUserUseCase.execute.mockRejectedValue(
        new Error(
          'Email not verified. Please check your email and verify your account.',
        ),
      );

      const mockRequest = createMockRequest() as Request;
      await expect(controller.login(loginDto, mockRequest)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(controller.login(loginDto, mockRequest)).rejects.toThrow(
        'Email not verified',
      );
    });

    it('should return the remaining delay when login is rate limited', async () => {
      const loginDto: LoginUserDto = {
        email: 'john@example.com',
        password: 'password123',
      };
      const error = new Error('Too many attempts');
      (error as Error & { remainingDelayMs: number }).remainingDelayMs = 1500;
      mockLoginUserUseCase.execute.mockRejectedValue(error);

      try {
        await controller.login(loginDto, createMockRequest() as Request);
        throw new Error('login should have failed');
      } catch (caught) {
        expect(caught).toBeInstanceOf(UnauthorizedException);
        expect((caught as UnauthorizedException).getResponse()).toEqual({
          message: 'Too many attempts, please try again later',
          remainingDelaySeconds: 2,
        });
      }
    });

    it('should report zero delay when the rate limit has no remaining time', async () => {
      const loginDto: LoginUserDto = {
        email: 'john@example.com',
        password: 'password123',
      };
      mockLoginUserUseCase.execute.mockRejectedValue(
        new Error('Too many attempts'),
      );

      try {
        await controller.login(loginDto, createMockRequest() as Request);
        throw new Error('login should have failed');
      } catch (caught) {
        expect((caught as UnauthorizedException).getResponse()).toEqual({
          message: 'Too many attempts, please try again later',
          remainingDelaySeconds: 0,
        });
      }
    });

    it('should use the first forwarded ip address', async () => {
      const loginDto: LoginUserDto = {
        email: 'john@example.com',
        password: 'password123',
      };
      mockLoginUserUseCase.execute.mockResolvedValue({
        user: {
          id: 'user-id',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        tokens: {
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
        },
      });

      await controller.login(loginDto, {
        headers: { 'x-forwarded-for': ' 203.0.113.10, 10.0.0.1' },
        socket: { remoteAddress: '127.0.0.1' },
      } as unknown as Request);

      expect(mockLoginUserUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ ipAddress: '203.0.113.10' }),
      );
    });

    it('should fall back to unknown when no address is available', async () => {
      const loginDto: LoginUserDto = {
        email: 'john@example.com',
        password: 'password123',
      };
      mockLoginUserUseCase.execute.mockResolvedValue({
        user: {
          id: 'user-id',
          name: 'John Doe',
          email: 'john@example.com',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        tokens: {
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
        },
      });

      await controller.login(loginDto, {
        headers: {},
        socket: {},
      } as unknown as Request);

      expect(mockLoginUserUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ ipAddress: 'unknown' }),
      );
    });
  });

  describe('refresh', () => {
    it('should refresh token successfully', async () => {
      const refreshTokenDto: RefreshTokenDto = {
        refreshToken: 'valid-refresh-token',
      };

      const mockResponse = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      };

      mockRefreshTokenUseCase.execute.mockResolvedValue(mockResponse);

      const result = await controller.refresh(refreshTokenDto);

      expect(result).toEqual({
        accessToken: mockResponse.accessToken,
        expiresIn: 900,
      });

      expect(mockRefreshTokenUseCase.execute).toHaveBeenCalledWith({
        refreshToken: refreshTokenDto.refreshToken,
      });
    });

    it('should throw UnauthorizedException for invalid refresh token', async () => {
      const refreshTokenDto: RefreshTokenDto = {
        refreshToken: 'invalid-refresh-token',
      };

      mockRefreshTokenUseCase.execute.mockRejectedValue(
        new Error('Invalid refresh token'),
      );

      await expect(controller.refresh(refreshTokenDto)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(controller.refresh(refreshTokenDto)).rejects.toThrow(
        'Invalid refresh token',
      );
    });
  });

  describe('verifyEmail', () => {
    it('should verify email successfully', async () => {
      const verifyEmailDto: VerifyEmailDto = {
        token: 'valid-verification-token',
      };

      const mockResponse = {
        success: true,
        message: 'E-mail verificado com sucesso!',
      };

      mockVerifyEmailUseCase.execute.mockResolvedValue(mockResponse);

      const result = await controller.verifyEmail(verifyEmailDto);

      expect(result).toEqual(mockResponse);
      expect(mockVerifyEmailUseCase.execute).toHaveBeenCalledWith({
        token: verifyEmailDto.token,
      });
    });

    it('should throw BadRequestException for invalid token', async () => {
      const verifyEmailDto: VerifyEmailDto = {
        token: 'invalid-token',
      };

      mockVerifyEmailUseCase.execute.mockRejectedValue(
        new Error('Invalid verification token'),
      );

      await expect(controller.verifyEmail(verifyEmailDto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(controller.verifyEmail(verifyEmailDto)).rejects.toThrow(
        'Invalid verification token',
      );
    });

    it('should throw BadRequestException for expired token', async () => {
      const verifyEmailDto: VerifyEmailDto = {
        token: 'expired-token',
      };

      mockVerifyEmailUseCase.execute.mockRejectedValue(
        new Error('Verification token has expired'),
      );

      await expect(controller.verifyEmail(verifyEmailDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('resendVerification', () => {
    it('should resend verification email successfully', async () => {
      const resendVerificationDto: ResendVerificationDto = {
        email: 'john@example.com',
      };

      const mockResponse = {
        success: true,
        message: 'E-mail de verificação reenviado com sucesso!',
      };

      mockResendVerificationEmailUseCase.execute.mockResolvedValue(
        mockResponse,
      );

      const result = await controller.resendVerification(resendVerificationDto);

      expect(result).toEqual(mockResponse);
      expect(mockResendVerificationEmailUseCase.execute).toHaveBeenCalledWith({
        email: resendVerificationDto.email,
      });
    });

    it('should throw BadRequestException when resend fails', async () => {
      const resendVerificationDto: ResendVerificationDto = {
        email: 'john@example.com',
      };

      mockResendVerificationEmailUseCase.execute.mockRejectedValue(
        new Error('Failed to send verification email'),
      );

      await expect(
        controller.resendVerification(resendVerificationDto),
      ).rejects.toThrow(BadRequestException);
      await expect(
        controller.resendVerification(resendVerificationDto),
      ).rejects.toThrow('Failed to resend verification email');
    });
  });

  describe('error handling', () => {
    it('should handle unexpected errors in register', async () => {
      const registerDto: RegisterUserDto = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      };

      mockRegisterUserUseCase.execute.mockRejectedValue(
        new Error('Database connection failed'),
      );

      await expect(controller.register(registerDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should handle unexpected errors in login', async () => {
      const loginDto: LoginUserDto = {
        email: 'john@example.com',
        password: 'password123',
      };

      mockLoginUserUseCase.execute.mockRejectedValue(
        new Error('Database connection failed'),
      );

      const mockRequest = createMockRequest() as Request;
      await expect(controller.login(loginDto, mockRequest)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should handle unexpected errors in refresh', async () => {
      const refreshTokenDto: RefreshTokenDto = {
        refreshToken: 'valid-refresh-token',
      };

      mockRefreshTokenUseCase.execute.mockRejectedValue(
        new Error('Database connection failed'),
      );

      await expect(controller.refresh(refreshTokenDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('forgotPassword', () => {
    it('should request a password reset', async () => {
      mockRequestPasswordResetUseCase.execute.mockResolvedValue({
        success: true,
        message: 'sent',
      });

      const result = await controller.forgotPassword({
        email: 'john@example.com',
      });

      expect(result).toEqual({ success: true, message: 'sent' });
      expect(mockRequestPasswordResetUseCase.execute).toHaveBeenCalledWith({
        email: 'john@example.com',
      });
    });

    it('should throw BadRequestException when the reset request fails', async () => {
      mockRequestPasswordResetUseCase.execute.mockRejectedValue(
        new Error('Email not verified'),
      );

      await expect(
        controller.forgotPassword({ email: 'john@example.com' }),
      ).rejects.toThrow('Email not verified');
    });
  });

  describe('resetPassword', () => {
    it('should reset the password', async () => {
      mockResetPasswordUseCase.execute.mockResolvedValue({
        success: true,
        message: 'ok',
      });

      const result = await controller.resetPassword({
        token: 'token',
        newPassword: 'password123',
      });

      expect(result).toEqual({ success: true, message: 'ok' });
      expect(mockResetPasswordUseCase.execute).toHaveBeenCalledWith({
        token: 'token',
        newPassword: 'password123',
      });
    });

    it('should throw BadRequestException when the reset token is invalid', async () => {
      mockResetPasswordUseCase.execute.mockRejectedValue(
        new Error('Invalid token'),
      );

      await expect(
        controller.resetPassword({
          token: 'bad',
          newPassword: 'password123',
        }),
      ).rejects.toThrow('Invalid token');
    });
  });
});
