import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedRegistrationRoles1730000000000
  implements MigrationInterface
{
  name = 'SeedRegistrationRoles1730000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "roles" ("role_name", "description")
      SELECT 'admin', 'Administrator'
      WHERE NOT EXISTS (
        SELECT 1 FROM "roles"
        WHERE lower(trim("role_name")) = 'admin'
      )
    `);
    await queryRunner.query(`
      INSERT INTO "roles" ("role_name", "description")
      SELECT 'guru', 'Pengajar'
      WHERE NOT EXISTS (
        SELECT 1 FROM "roles"
        WHERE lower(trim("role_name")) = 'guru'
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "roles"
      WHERE "role_name" = 'guru'
        AND NOT EXISTS (
          SELECT 1 FROM "users" WHERE "users"."role_id" = "roles"."id"
        )
    `);
  }
}
