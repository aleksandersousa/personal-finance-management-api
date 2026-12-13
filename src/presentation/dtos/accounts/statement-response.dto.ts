import { ApiProperty } from '@nestjs/swagger';
import { StatementStatus } from '@domain/models/statement.model';

export class StatementPurchaseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  description: string;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  issueDate: Date;

  @ApiProperty({ nullable: true })
  categoryId: string | null;

  @ApiProperty({ nullable: true })
  categoryName: string | null;

  @ApiProperty({ nullable: true })
  categoryColor: string | null;

  @ApiProperty({ nullable: true, required: false })
  installmentNumber?: number | null;

  @ApiProperty({ nullable: true, required: false })
  installmentCount?: number | null;

  @ApiProperty({ required: false })
  isPaid?: boolean;
}

export class StatementResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  accountId: string;

  @ApiProperty({ required: false })
  accountName?: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  periodStart: Date;

  @ApiProperty()
  periodEnd: Date;

  @ApiProperty()
  dueDate: Date;

  @ApiProperty({ enum: StatementStatus })
  status: StatementStatus;

  @ApiProperty({ nullable: true })
  paidAt: Date | null;

  @ApiProperty()
  amount: number;

  @ApiProperty({ type: [StatementPurchaseDto] })
  entries: StatementPurchaseDto[];

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class ToggleStatementPaymentStatusResponseDto {
  @ApiProperty()
  statementId: string;

  @ApiProperty()
  isPaid: boolean;

  @ApiProperty({ nullable: true })
  paidAt: Date | null;
}
