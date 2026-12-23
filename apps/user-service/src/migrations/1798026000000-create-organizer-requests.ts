import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrganizerRequests1798026000000 implements MigrationInterface {
  name = 'CreateOrganizerRequests1798026000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE organizer_requests (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        organization_name varchar(200) NOT NULL,
        eik varchar(13) NOT NULL,
        phone varchar(20) NOT NULL,
        description varchar(1000) NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
        reviewed_by uuid REFERENCES users (id),
        reviewed_at timestamptz,
        reject_reason varchar(500),
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_organizer_requests_pending_user
      ON organizer_requests (user_id) WHERE status = 'PENDING'
    `);
    await queryRunner.query(
      'CREATE INDEX idx_organizer_requests_user_id ON organizer_requests (user_id)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_organizer_requests_status_created_at ON organizer_requests (status, created_at)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE organizer_requests');
  }
}
