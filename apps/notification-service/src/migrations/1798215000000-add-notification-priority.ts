import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotificationPriority1798215000000 implements MigrationInterface {
  name = 'AddNotificationPriority1798215000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE notifications ADD COLUMN priority smallint NOT NULL DEFAULT 0',
    );
    await queryRunner.query('DROP INDEX idx_notifications_pending');
    await queryRunner.query(
      `CREATE INDEX idx_notifications_pending ON notifications (priority, next_attempt_at) WHERE status = 'PENDING'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX idx_notifications_pending');
    await queryRunner.query('ALTER TABLE notifications DROP COLUMN priority');
    await queryRunner.query(
      `CREATE INDEX idx_notifications_pending ON notifications (next_attempt_at) WHERE status = 'PENDING'`,
    );
  }
}
