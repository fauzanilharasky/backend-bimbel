import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAdminUsers1710000000000 implements MigrationInterface {
  name = 'CreateAdminUsers1710000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "admin_users" (
        "id" SERIAL NOT NULL,
        "fullName" character varying(100) NOT NULL,
        "email" character varying(254) NOT NULL,
        "phone" character varying(32) NOT NULL,
        "passwordHash" character varying(255) NOT NULL,
        "role" character varying(20) NOT NULL DEFAULT 'admin',
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_admin_users_email" UNIQUE ("email"),
        CONSTRAINT "PK_admin_users_id" PRIMARY KEY ("id")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "admin_users"');
  }
}
