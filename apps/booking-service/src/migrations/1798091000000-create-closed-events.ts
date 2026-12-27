import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateClosedEvents1798091000000 implements MigrationInterface {
  name = 'CreateClosedEvents1798091000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE closed_events (
        event_id uuid PRIMARY KEY
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE closed_events');
  }
}
