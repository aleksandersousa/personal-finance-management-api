import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountRepository } from '@/data/protocols/repositories/account-repository';
import {
  Account,
  AccountCreateData,
  AccountType,
  AccountUpdateData,
} from '@domain/models/account.model';
import { AccountEntity } from '../entities/account.entity';
import { StatementEntity } from '../entities/statement.entity';

@Injectable()
export class TypeormAccountRepository implements AccountRepository {
  constructor(
    @InjectRepository(AccountEntity)
    private readonly accountRepository: Repository<AccountEntity>,
    @InjectRepository(StatementEntity)
    private readonly statementRepository: Repository<StatementEntity>,
  ) {}

  async create(data: AccountCreateData): Promise<Account> {
    const entity = this.accountRepository.create({
      userId: data.userId,
      name: data.name,
      type: AccountType.CREDIT_CARD,
      closingDay: data.closingDay,
      dueDay: data.dueDay,
    });
    const saved = await this.accountRepository.save(entity);
    return this.mapToModel(saved);
  }

  async findById(id: string): Promise<Account | null> {
    const entity = await this.accountRepository.findOne({ where: { id } });
    return entity ? this.mapToModel(entity) : null;
  }

  async findByUserId(userId: string): Promise<Account[]> {
    const entities = await this.accountRepository.find({
      where: { userId },
      order: { name: 'ASC' },
    });
    return entities.map(entity => this.mapToModel(entity));
  }

  async findByUserIdAndName(
    userId: string,
    name: string,
  ): Promise<Account | null> {
    const entity = await this.accountRepository.findOne({
      where: { userId, name },
    });
    return entity ? this.mapToModel(entity) : null;
  }

  async update(id: string, data: AccountUpdateData): Promise<Account> {
    const payload: Partial<AccountEntity> = {};
    if (data.name !== undefined) payload.name = data.name;
    if (data.closingDay !== undefined) payload.closingDay = data.closingDay;
    if (data.dueDay !== undefined) payload.dueDay = data.dueDay;
    await this.accountRepository.update(id, payload);
    const updated = await this.accountRepository.findOne({ where: { id } });
    if (!updated) {
      throw new Error('Account not found');
    }
    return this.mapToModel(updated);
  }

  async delete(id: string): Promise<void> {
    const result = await this.accountRepository.delete(id);
    if (result.affected === 0) {
      throw new Error('Account not found');
    }
  }

  async hasPurchases(accountId: string): Promise<boolean> {
    const count = await this.statementRepository
      .createQueryBuilder('statement')
      .innerJoin('statement.entries', 'entry')
      .where('statement.accountId = :accountId', { accountId })
      .getCount();
    return count > 0;
  }

  private mapToModel(entity: AccountEntity): Account {
    return {
      id: entity.id,
      userId: entity.userId,
      name: entity.name,
      type: entity.type,
      closingDay: entity.closingDay,
      dueDay: entity.dueDay,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
