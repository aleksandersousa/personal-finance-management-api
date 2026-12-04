import { SCHEMA_NAME, TABLE_NAMES } from '@/domain/constants';
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCreditCardStatements1773000000000
  implements MigrationInterface
{
  name = 'CreateCreditCardStatements1773000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ACCOUNTS}" (
        "id" uuid PRIMARY KEY DEFAULT public.uuid_generate_v4(),
        "id_user" uuid NOT NULL,
        "name" varchar NOT NULL,
        "type" varchar NOT NULL,
        "closing_day" integer NOT NULL,
        "due_day" integer NOT NULL,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_accounts_closing_day" CHECK ("closing_day" BETWEEN 1 AND 28),
        CONSTRAINT "CHK_accounts_due_day" CHECK ("due_day" BETWEEN 1 AND 28),
        CONSTRAINT "FK_accounts_users" FOREIGN KEY ("id_user")
          REFERENCES "${SCHEMA_NAME}"."${TABLE_NAMES.USERS}"("id")
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_accounts_user_name"
      ON "${SCHEMA_NAME}"."${TABLE_NAMES.ACCOUNTS}" ("id_user", "name")
    `);

    await queryRunner.query(`
      CREATE TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.STATEMENTS}" (
        "id" uuid PRIMARY KEY DEFAULT public.uuid_generate_v4(),
        "id_account" uuid NOT NULL,
        "id_user" uuid NOT NULL,
        "period_start" date NOT NULL,
        "period_end" date NOT NULL,
        "due_date" timestamp NOT NULL,
        "status" varchar NOT NULL,
        "paid_at" timestamp NULL,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_statements_accounts" FOREIGN KEY ("id_account")
          REFERENCES "${SCHEMA_NAME}"."${TABLE_NAMES.ACCOUNTS}"("id")
          ON DELETE CASCADE,
        CONSTRAINT "FK_statements_users" FOREIGN KEY ("id_user")
          REFERENCES "${SCHEMA_NAME}"."${TABLE_NAMES.USERS}"("id")
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_statements_account_period_end"
      ON "${SCHEMA_NAME}"."${TABLE_NAMES.STATEMENTS}" ("id_account", "period_end")
    `);

    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      ADD COLUMN "id_statement" uuid NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      ADD CONSTRAINT "FK_entries_statements"
      FOREIGN KEY ("id_statement")
      REFERENCES "${SCHEMA_NAME}"."${TABLE_NAMES.STATEMENTS}"("id")
      ON DELETE SET NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      DROP CONSTRAINT "FK_entries_statements"
    `);
    await queryRunner.query(`
      ALTER TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ENTRIES}"
      DROP COLUMN "id_statement"
    `);
    await queryRunner.query(
      `DROP TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.STATEMENTS}"`,
    );
    await queryRunner.query(
      `DROP TABLE "${SCHEMA_NAME}"."${TABLE_NAMES.ACCOUNTS}"`,
    );
  }
}
