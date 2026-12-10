import { MigrationInterface, QueryRunner } from 'typeorm';

interface AccountStatusConstraint {
  definition: string;
  comment: string | null;
}

const constraintName = 'users_account_status_check';
const backupTable = '_migration_1740000000000_account_status_check';

export class AllowPendingAccountStatus1740000000000
  implements MigrationInterface
{
  name = 'AllowPendingAccountStatus1740000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "public"."${backupTable}" (
        "id" integer PRIMARY KEY,
        "definition" text,
        "comment" text
      )
    `);

    const constraints = (await queryRunner.query(
      `
        SELECT pg_get_constraintdef(constraint_row.oid) AS definition,
               obj_description(constraint_row.oid, 'pg_constraint') AS comment
        FROM pg_constraint AS constraint_row
        WHERE constraint_row.conrelid = '"public"."users"'::regclass
          AND constraint_row.conname = $1
          AND constraint_row.contype = 'c'
      `,
      [constraintName],
    )) as AccountStatusConstraint[];
    const existing = constraints[0];

    await queryRunner.query(
      `INSERT INTO "public"."${backupTable}" ("id", "definition", "comment")
       VALUES (1, $1, $2)`,
      [existing?.definition ?? null, existing?.comment ?? null],
    );

    if (existing) {
      const prefix = 'CHECK (';
      if (
        !existing.definition.startsWith(prefix) ||
        !existing.definition.endsWith(')')
      ) {
        throw new Error(
          `Cannot safely update ${constraintName}: unexpected definition.`,
        );
      }

      const originalExpression = existing.definition.slice(
        prefix.length,
        -1,
      );
      await queryRunner.query(
        `ALTER TABLE "public"."users" DROP CONSTRAINT "${constraintName}"`,
      );
      await queryRunner.query(`
        ALTER TABLE "public"."users"
        ADD CONSTRAINT "${constraintName}"
        CHECK ((${originalExpression}) OR "account_status" = 'pending')
      `);
      return;
    }

    await queryRunner.query(`
      ALTER TABLE "public"."users"
      ADD CONSTRAINT "${constraintName}"
      CHECK ("account_status" IS NULL OR "account_status" IN ('active', 'pending'))
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const state = (await queryRunner.query(
      `SELECT "definition", "comment"
       FROM "public"."${backupTable}"
       WHERE "id" = 1`,
    )) as AccountStatusConstraint[];
    if (!state[0]) {
      throw new Error('Account-status constraint backup was not found.');
    }

    await queryRunner.query(`
      ALTER TABLE "public"."users"
      DROP CONSTRAINT IF EXISTS "${constraintName}"
    `);

    if (state[0].definition) {
      await queryRunner.query(`
        ALTER TABLE "public"."users"
        ADD CONSTRAINT "${constraintName}" ${state[0].definition}
      `);
      if (state[0].comment) {
        const escapedComment = state[0].comment.replace(/'/g, "''");
        await queryRunner.query(`
          COMMENT ON CONSTRAINT "${constraintName}" ON "public"."users"
          IS '${escapedComment}'
        `);
      }
    }

    await queryRunner.query(`DROP TABLE "public"."${backupTable}"`);
  }
}
