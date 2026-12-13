import { SCHEMA_NAME, TABLE_NAMES } from '@/domain/constants';
import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEntryInstallments1774000000000 implements MigrationInterface {
  name = 'AddEntryInstallments1774000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      ADD COLUMN "installment_group_id" uuid NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      ADD COLUMN "installment_number" integer NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      ADD COLUMN "installment_count" integer NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_entries_installment_group_id"
      ON "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}" ("installment_group_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "${SCHEMA_NAME}"."IDX_entries_installment_group_id"
    `);
    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      DROP COLUMN "installment_count"
    `);
    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      DROP COLUMN "installment_number"
    `);
    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      DROP COLUMN "installment_group_id"
    `);
  }
}
