import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEventChangeRequests1798056000000 implements MigrationInterface {
  name = 'CreateEventChangeRequests1798056000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE event_change_requests (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        event_id uuid NOT NULL
          CONSTRAINT event_change_requests_event_id_fkey REFERENCES events (id),
        changes jsonb NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'PENDING'
          CONSTRAINT event_change_requests_status_check
          CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
        reviewed_by uuid,
        reviewed_at timestamptz,
        reject_reason text,
        created_at timestamptz(3) NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX uq_event_change_requests_pending ON event_change_requests (event_id) WHERE status = 'PENDING'`,
    );
    await queryRunner.query(
      'CREATE INDEX idx_event_change_requests_queue ON event_change_requests (status, created_at, id)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE event_change_requests');
  }
}
