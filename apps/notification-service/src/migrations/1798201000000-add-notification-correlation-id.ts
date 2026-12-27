import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotificationCorrelationId1798201000000 implements MigrationInterface {
  name = 'AddNotificationCorrelationId1798201000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE notifications ADD COLUMN correlation_id varchar(64)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE notifications DROP COLUMN correlation_id',
    );
  }
}
