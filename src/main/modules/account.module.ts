import { Module } from '@nestjs/common';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { AccountEntity } from '@infra/db/typeorm/entities/account.entity';
import { StatementEntity } from '@infra/db/typeorm/entities/statement.entity';
import { EntryEntity } from '@infra/db/typeorm/entities/entry.entity';
import { AccountController } from '@presentation/controllers/account.controller';
import { StatementController } from '@presentation/controllers/statement.controller';
import {
  makeAccountRepository,
  makeStatementRepository,
} from '@/main/factories/repositories';
import {
  makeAddAccountFactory,
  makeDeleteAccountFactory,
  makeGetStatementFactory,
  makeListAccountsFactory,
  makeToggleStatementPaymentStatusFactory,
  makeUpdateAccountFactory,
} from '@main/factories/usecases/accounts';
import { AuthModule } from './auth.module';
import { ObservabilityModule } from './observability.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([AccountEntity, StatementEntity, EntryEntity]),
    AuthModule,
    ObservabilityModule,
  ],
  controllers: [AccountController, StatementController],
  providers: [
    {
      provide: 'AccountRepository',
      useFactory: makeAccountRepository,
      inject: [
        getRepositoryToken(AccountEntity),
        getRepositoryToken(StatementEntity),
      ],
    },
    {
      provide: 'StatementRepository',
      useFactory: makeStatementRepository,
      inject: [
        getRepositoryToken(StatementEntity),
        getRepositoryToken(EntryEntity),
      ],
    },
    {
      provide: 'AddAccountUseCase',
      useFactory: makeAddAccountFactory,
      inject: ['AccountRepository', 'UserRepository'],
    },
    {
      provide: 'ListAccountsUseCase',
      useFactory: makeListAccountsFactory,
      inject: ['AccountRepository'],
    },
    {
      provide: 'UpdateAccountUseCase',
      useFactory: makeUpdateAccountFactory,
      inject: ['AccountRepository'],
    },
    {
      provide: 'DeleteAccountUseCase',
      useFactory: makeDeleteAccountFactory,
      inject: ['AccountRepository'],
    },
    {
      provide: 'GetStatementUseCase',
      useFactory: makeGetStatementFactory,
      inject: ['StatementRepository'],
    },
    {
      provide: 'ToggleStatementPaymentStatusUseCase',
      useFactory: makeToggleStatementPaymentStatusFactory,
      inject: ['StatementRepository', 'UserRepository'],
    },
  ],
  exports: ['AccountRepository', 'StatementRepository'],
})
export class AccountModule {}
