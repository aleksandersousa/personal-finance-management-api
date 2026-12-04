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
import { AccountType } from '@domain/models/account.model';
import { UserEntity } from './user.entity';
import { StatementEntity } from './statement.entity';

@Entity(TABLE_NAMES.ACCOUNTS)
export class AccountEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_user' })
  userId: string;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar' })
  type: AccountType;

  @Column({ name: 'closing_day', type: 'int' })
  closingDay: number;

  @Column({ name: 'due_day', type: 'int' })
  dueDay: number;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_user' })
  user: UserEntity;

  @OneToMany(
    () => StatementEntity,
    statement => statement.account,
  )
  statements: StatementEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
