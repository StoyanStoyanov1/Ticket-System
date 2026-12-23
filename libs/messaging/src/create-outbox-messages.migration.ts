import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOutboxMessages1798070000000 implements MigrationInterface {
  name = 'CreateOutboxMessages1798070000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE outbox_messages (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        topic varchar(100) NOT NULL,
        message_key varchar(100) NOT NULL,
        payload jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        published_at timestamptz
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_outbox_messages_unpublished ON outbox_messages (created_at, id) WHERE published_at IS NULL',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE outbox_messages');
  }
}
