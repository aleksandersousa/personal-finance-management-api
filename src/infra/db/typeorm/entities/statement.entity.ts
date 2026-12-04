import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TABLE_NAMES } from '@/domain/constants';
import { StatementStatus } from '@domain/models/statement.model';
import { AccountEntity } from './account.entity';
import { UserEntity } from './user.entity';
import { EntryEntity } from './entry.entity';

@Entity(TABLE_NAMES.STATEMENTS)
export class StatementEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_account' })
  accountId: string;

  @Column({ name: 'id_user' })
  userId: string;

  @Column({ name: 'period_start', type: 'date' })
  periodStart: Date;

  @Column({ name: 'period_end', type: 'date' })
  periodEnd: Date;

  @Column({ name: 'due_date', type: 'timestamp' })
  dueDate: Date;

  @Column({ type: 'varchar' })
  status: StatementStatus;

  @Column({ name: 'paid_at', type: 'timestamp', nullable: true })
  paidAt: Date | null;

  @ManyToOne(
    () => AccountEntity,
    account => account.statements,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn({ name: 'id_account' })
  account: AccountEntity;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_user' })
  user: UserEntity;

  @OneToMany(
    () => EntryEntity,
    entry => entry.statement,
  )
  entries: EntryEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
