import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotifications1798112000000 implements MigrationInterface {
  name = 'CreateNotifications1798112000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE notifications (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        user_id uuid NOT NULL,
        source_message_id uuid NOT NULL,
        type varchar(50) NOT NULL,
        payload jsonb NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'PENDING',
        attempts integer NOT NULL DEFAULT 0,
        next_attempt_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz(3) NOT NULL DEFAULT now(),
        sent_at timestamptz,
        CONSTRAINT notifications_source_user_key UNIQUE (source_message_id, user_id),
        CONSTRAINT notifications_status_check CHECK (status IN ('PENDING', 'SENT', 'FAILED'))
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_notifications_user ON notifications (user_id, created_at, id)',
    );
    await queryRunner.query(
      `CREATE INDEX idx_notifications_pending ON notifications (next_attempt_at) WHERE status = 'PENDING'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE notifications');
  }
}
