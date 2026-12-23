import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEvents1798042000000 implements MigrationInterface {
  name = 'CreateEvents1798042000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE events (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        organizer_id uuid NOT NULL,
        category_id uuid NOT NULL
          CONSTRAINT events_category_id_fkey REFERENCES categories (id),
        address_id uuid NOT NULL
          CONSTRAINT events_address_id_fkey REFERENCES addresses (id),
        title varchar(200) NOT NULL,
        description text NOT NULL,
        starts_at timestamptz NOT NULL,
        review_status varchar(20) NOT NULL DEFAULT 'PENDING'
          CONSTRAINT events_review_status_check
          CHECK (review_status IN ('PENDING', 'APPROVED', 'REJECTED')),
        reviewed_by uuid,
        reject_reason text,
        removed_reason text,
        version integer NOT NULL,
        deleted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_events_organizer_id ON events (organizer_id)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_events_category_id ON events (category_id)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_events_address_id ON events (address_id)',
    );
    await queryRunner.query(`
      CREATE TABLE ticket_types (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        event_id uuid NOT NULL
          CONSTRAINT ticket_types_event_id_fkey REFERENCES events (id),
        name varchar(100) NOT NULL,
        price numeric(10,2) NOT NULL
          CONSTRAINT ticket_types_price_check CHECK (price >= 0),
        initial_quantity integer NOT NULL
          CONSTRAINT ticket_types_initial_quantity_check CHECK (initial_quantity > 0),
        CONSTRAINT uq_ticket_types_event_name UNIQUE (event_id, name)
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE ticket_types');
    await queryRunner.query('DROP TABLE events');
  }
}
