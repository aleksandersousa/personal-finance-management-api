import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AddAccountUseCase } from '@domain/usecases/add-account.usecase';
import { ListAccountsUseCase } from '@domain/usecases/list-accounts.usecase';
import { UpdateAccountUseCase } from '@domain/usecases/update-account.usecase';
import { DeleteAccountUseCase } from '@domain/usecases/delete-account.usecase';
import {
  AccountResponseDto,
  CreateAccountDto,
  UpdateAccountDto,
} from '../dtos';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { User } from '../decorators/user.decorator';
import { UserPayload } from '@domain/models/user.model';

@ApiTags('accounts')
@Controller('accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(
    @Inject('AddAccountUseCase')
    private readonly addAccountUseCase: AddAccountUseCase,
    @Inject('ListAccountsUseCase')
    private readonly listAccountsUseCase: ListAccountsUseCase,
    @Inject('UpdateAccountUseCase')
    private readonly updateAccountUseCase: UpdateAccountUseCase,
    @Inject('DeleteAccountUseCase')
    private readonly deleteAccountUseCase: DeleteAccountUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List credit card accounts' })
  @ApiUnauthorizedResponse({ description: 'Invalid or missing JWT token' })
  async list(@User() user: UserPayload): Promise<AccountResponseDto[]> {
    return this.listAccountsUseCase.execute({ userId: user.id });
  }

  @Post()
  @ApiOperation({ summary: 'Create a credit card account' })
  async create(
    @Body(ValidationPipe) body: CreateAccountDto,
    @User() user: UserPayload,
  ): Promise<AccountResponseDto> {
    try {
      return await this.addAccountUseCase.execute({
        userId: user.id,
        name: body.name,
        closingDay: body.closingDay,
        dueDay: body.dueDay,
      });
    } catch (error) {
      throw this.toHttpError(error);
    }
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a credit card account' })
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) body: UpdateAccountDto,
    @User() user: UserPayload,
  ): Promise<AccountResponseDto> {
    try {
      return await this.updateAccountUseCase.execute({
        id,
        userId: user.id,
        name: body.name,
        closingDay: body.closingDay,
        dueDay: body.dueDay,
      });
    } catch (error) {
      throw this.toHttpError(error);
    }
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a credit card account' })
  async delete(
    @Param('id') id: string,
    @User() user: UserPayload,
  ): Promise<{ deletedAt: Date }> {
    try {
      return await this.deleteAccountUseCase.execute({
        id,
        userId: user.id,
      });
    } catch (error) {
      throw this.toHttpError(error);
    }
  }

  private toHttpError(error: { message?: string }) {
    const message = error.message || 'Failed to process account';
    if (message.toLowerCase().includes('not found')) {
      return new NotFoundException(message);
    }
    return new BadRequestException(message);
  }
}
