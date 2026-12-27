import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameFavoriteCategoriesToUserPreferences1798220000000 implements MigrationInterface {
  name = 'RenameFavoriteCategoriesToUserPreferences1798220000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE favorite_categories RENAME TO user_preferences',
    );
    await queryRunner.query(
      'ALTER TABLE user_preferences RENAME CONSTRAINT favorite_categories_pkey TO user_preferences_pkey',
    );
    await queryRunner.query(
      'ALTER INDEX idx_favorite_categories_category_id RENAME TO idx_user_preferences_category_id',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER INDEX idx_user_preferences_category_id RENAME TO idx_favorite_categories_category_id',
    );
    await queryRunner.query(
      'ALTER TABLE user_preferences RENAME CONSTRAINT user_preferences_pkey TO favorite_categories_pkey',
    );
    await queryRunner.query(
      'ALTER TABLE user_preferences RENAME TO favorite_categories',
    );
  }
}
