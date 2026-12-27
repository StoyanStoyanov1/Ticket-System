import * as argon2 from 'argon2';
import { MigrationInterface, QueryRunner } from 'typeorm';
import { PASSWORD_HASH_OPTIONS } from '../auth/services/password.service.js';

const STRONG_PASSWORD =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])[\x21-\x7E]{8,64}$/;

export class SeedAdmin1798026000001 implements MigrationInterface {
  name = 'SeedAdmin1798026000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) {
      throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
    }
    if (!STRONG_PASSWORD.test(password)) {
      throw new Error(
        'ADMIN_PASSWORD must be 8 to 64 Latin characters with a lowercase letter, an uppercase letter, a digit and a special character',
      );
    }
    const existing = await queryRunner.query(
      'SELECT 1 FROM users WHERE email = $1',
      [email],
    );
    if (existing.length > 0) {
      throw new Error('ADMIN_EMAIL is already registered, use another email');
    }
    const passwordHash = await argon2.hash(password, PASSWORD_HASH_OPTIONS);
    await queryRunner.query(
      `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, 'Admin', 'ADMIN')`,
      [email, passwordHash],
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DELETE FROM users WHERE email = $1', [
      process.env.ADMIN_EMAIL?.trim().toLowerCase(),
    ]);
  }
}
