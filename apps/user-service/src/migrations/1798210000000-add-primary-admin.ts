import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPrimaryAdmin1798210000000 implements MigrationInterface {
  name = 'AddPrimaryAdmin1798210000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE users ADD COLUMN is_primary_admin boolean NOT NULL DEFAULT false',
    );
    await queryRunner.query(
      `UPDATE users SET is_primary_admin = true
       WHERE id = (SELECT id FROM users WHERE role = 'ADMIN' ORDER BY created_at, id LIMIT 1)`,
    );
    await queryRunner.query(
      `ALTER TABLE users ADD CONSTRAINT users_primary_admin_check CHECK (NOT is_primary_admin OR role = 'ADMIN')`,
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX uq_users_primary_admin ON users (is_primary_admin) WHERE is_primary_admin',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE users DROP COLUMN is_primary_admin');
  }
}
