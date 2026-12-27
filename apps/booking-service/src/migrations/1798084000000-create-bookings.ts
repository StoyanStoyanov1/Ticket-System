import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBookings1798084000000 implements MigrationInterface {
  name = 'CreateBookings1798084000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE bookings (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        user_id uuid NOT NULL,
        event_id uuid NOT NULL,
        ticket_type_id uuid NOT NULL,
        quantity integer NOT NULL,
        unit_price numeric(10,2) NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'CONFIRMED',
        cancel_reason text,
        idempotency_key uuid NOT NULL,
        created_at timestamptz(3) NOT NULL DEFAULT now(),
        cancelled_at timestamptz,
        CONSTRAINT bookings_quantity_check CHECK (quantity > 0),
        CONSTRAINT bookings_unit_price_check CHECK (unit_price >= 0),
        CONSTRAINT bookings_status_check CHECK (status IN ('CONFIRMED', 'CANCELLED'))
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX uq_bookings_user_idempotency_key ON bookings (user_id, idempotency_key)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_bookings_user_created ON bookings (user_id, created_at, id)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_bookings_event_id ON bookings (event_id)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE bookings');
  }
}
