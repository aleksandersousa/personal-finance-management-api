import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StatementRepository } from '@/data/protocols/repositories/statement-repository';
import {
  Statement,
  StatementCreateData,
  StatementDetails,
  StatementStatus,
} from '@domain/models/statement.model';
import { StatementEntity } from '../entities/statement.entity';
import { EntryEntity } from '../entities/entry.entity';

@Injectable()
export class TypeormStatementRepository implements StatementRepository {
  constructor(
    @InjectRepository(StatementEntity)
    private readonly statementRepository: Repository<StatementEntity>,
    @InjectRepository(EntryEntity)
    private readonly entryRepository: Repository<EntryEntity>,
  ) {}

  async create(data: StatementCreateData): Promise<Statement> {
    const entity = this.statementRepository.create({
      accountId: data.accountId,
      userId: data.userId,
      periodStart: data.periodStart,
      periodEnd: data.periodEnd,
      dueDate: data.dueDate,
      status: StatementStatus.OPEN,
      paidAt: null,
    });
    const saved = await this.statementRepository.save(entity);
    return this.mapToModel(saved);
  }

  async findById(id: string): Promise<Statement | null> {
    const entity = await this.statementRepository.findOne({
      where: { id },
      relations: ['account'],
    });
    return entity ? this.mapToModel(entity) : null;
  }

  async findByIdForUser(
    id: string,
    userId: string,
  ): Promise<StatementDetails | null> {
    const entity = await this.statementRepository.findOne({
      where: { id, userId },
      relations: ['account', 'entries', 'entries.category'],
    });
    if (!entity) {
      return null;
    }
    const entries = (entity.entries ?? []).sort(
      (left, right) =>
        new Date(left.issueDate).getTime() -
        new Date(right.issueDate).getTime(),
    );
    return {
      ...this.mapToModel(entity),
      amount: entries.reduce((sum, entry) => sum + Number(entry.amount), 0),
      entries: entries.map(entry => ({
        id: entry.id,
        description: entry.description,
        amount: Number(entry.amount),
        issueDate: entry.issueDate,
        categoryId: entry.categoryId,
        categoryName: entry.category?.name ?? null,
        categoryColor: entry.category?.color ?? null,
        installmentNumber: entry.installmentNumber ?? null,
        installmentCount: entry.installmentCount ?? null,
        isPaid: entity.status === StatementStatus.PAID,
      })),
    };
  }

  async findByAccountIdAndPeriodEnd(
    accountId: string,
    periodEnd: Date,
  ): Promise<Statement | null> {
    const year = periodEnd.getFullYear();
    const month = String(periodEnd.getMonth() + 1).padStart(2, '0');
    const day = String(periodEnd.getDate()).padStart(2, '0');
    const entity = await this.statementRepository
      .createQueryBuilder('statement')
      .leftJoinAndSelect('statement.account', 'account')
      .where('statement.accountId = :accountId', { accountId })
      .andWhere('statement.periodEnd = :periodEnd', {
        periodEnd: `${year}-${month}-${day}`,
      })
      .getOne();
    return entity ? this.mapToModel(entity) : null;
  }

  async updateStatus(
    id: string,
    status: StatementStatus,
    paidAt: Date | null,
  ): Promise<Statement> {
    await this.statementRepository.update(id, { status, paidAt });
    const updated = await this.statementRepository.findOne({
      where: { id },
      relations: ['account'],
    });
    if (!updated) {
      throw new Error('Statement not found');
    }
    return this.mapToModel(updated);
  }

  async countEntries(statementId: string): Promise<number> {
    return this.entryRepository.count({ where: { statementId } });
  }

  async delete(id: string): Promise<void> {
    await this.statementRepository.delete(id);
  }

  private mapToModel(entity: StatementEntity): Statement {
    return {
      id: entity.id,
      accountId: entity.accountId,
      accountName: entity.account?.name,
      userId: entity.userId,
      periodStart: entity.periodStart,
      periodEnd: entity.periodEnd,
      dueDate: entity.dueDate,
      status: entity.status,
      paidAt: entity.paidAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
