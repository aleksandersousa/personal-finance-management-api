import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { GetStatementUseCase } from '@domain/usecases/get-statement.usecase';
import { ToggleStatementPaymentStatusUseCase } from '@domain/usecases/toggle-statement-payment-status.usecase';
import {
  StatementResponseDto,
  ToggleEntryPaymentStatusDto,
  ToggleStatementPaymentStatusResponseDto,
} from '../dtos';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { User } from '../decorators/user.decorator';
import { UserPayload } from '@domain/models/user.model';

@ApiTags('statements')
@Controller('statements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class StatementController {
  constructor(
    @Inject('GetStatementUseCase')
    private readonly getStatementUseCase: GetStatementUseCase,
    @Inject('ToggleStatementPaymentStatusUseCase')
    private readonly toggleStatementPaymentStatusUseCase: ToggleStatementPaymentStatusUseCase,
  ) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get a credit card statement with purchases' })
  @ApiUnauthorizedResponse({ description: 'Invalid or missing JWT token' })
  async getById(
    @Param('id') id: string,
    @User() user: UserPayload,
  ): Promise<StatementResponseDto> {
    try {
      return await this.getStatementUseCase.execute({
        id,
        userId: user.id,
      });
    } catch (error) {
      throw this.toHttpError(error);
    }
  }

  @Patch(':id/payment-status')
  @ApiOperation({ summary: 'Pay or unpay a credit card statement' })
  async togglePaymentStatus(
    @Param('id') id: string,
    @Body(ValidationPipe) body: ToggleEntryPaymentStatusDto,
    @User() user: UserPayload,
  ): Promise<ToggleStatementPaymentStatusResponseDto> {
    try {
      return await this.toggleStatementPaymentStatusUseCase.execute({
        userId: user.id,
        statementId: id,
        isPaid: body.isPaid,
      });
    } catch (error) {
      throw this.toHttpError(error);
    }
  }

  private toHttpError(error: { message?: string }) {
    const message = error.message || 'Failed to process statement';
    if (message.toLowerCase().includes('not found')) {
      return new NotFoundException(message);
    }
    return new BadRequestException(message);
  }
}
