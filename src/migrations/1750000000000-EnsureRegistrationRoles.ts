import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnsureRegistrationRoles1750000000000
  implements MigrationInterface
{
  name = 'EnsureRegistrationRoles1750000000000';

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

  async down(): Promise<void> {
    // Keep seeded roles because existing accounts may reference them.
  }
}
