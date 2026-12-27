import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEventReviewQueueIndex1798049000000 implements MigrationInterface {
  name = 'AddEventReviewQueueIndex1798049000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE events ALTER COLUMN created_at TYPE timestamptz(3)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_events_review_queue ON events (review_status, created_at, id) WHERE deleted_at IS NULL',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX idx_events_review_queue');
    await queryRunner.query(
      'ALTER TABLE events ALTER COLUMN created_at TYPE timestamptz',
    );
  }
}
