import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '@domain/models/account.model';

export class AccountResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: AccountType })
  type: AccountType;

  @ApiProperty()
  closingDay: number;

  @ApiProperty()
  dueDay: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
