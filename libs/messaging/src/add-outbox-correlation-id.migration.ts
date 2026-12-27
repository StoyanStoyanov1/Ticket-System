import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOutboxCorrelationId1798200000000 implements MigrationInterface {
  name = 'AddOutboxCorrelationId1798200000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE outbox_messages ADD COLUMN correlation_id varchar(64)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE outbox_messages DROP COLUMN correlation_id',
    );
  }
}
