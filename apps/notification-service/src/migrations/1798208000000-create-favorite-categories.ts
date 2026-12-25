import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFavoriteCategories1798208000000 implements MigrationInterface {
  name = 'CreateFavoriteCategories1798208000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE favorite_categories (
        user_id uuid NOT NULL,
        category_id uuid NOT NULL,
        created_at timestamptz(3) NOT NULL DEFAULT now(),
        CONSTRAINT favorite_categories_pkey PRIMARY KEY (user_id, category_id)
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_favorite_categories_category_id ON favorite_categories (category_id)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE favorite_categories');
  }
}
