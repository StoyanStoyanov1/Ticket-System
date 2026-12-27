import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPublicEventsIndex1798063000000 implements MigrationInterface {
  name = 'AddPublicEventsIndex1798063000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX idx_events_public ON events (starts_at, id) WHERE review_status = 'APPROVED' AND deleted_at IS NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX idx_events_public');
  }
}
