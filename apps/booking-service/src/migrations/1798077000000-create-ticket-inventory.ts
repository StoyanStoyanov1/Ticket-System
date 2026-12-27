import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTicketInventory1798077000000 implements MigrationInterface {
  name = 'CreateTicketInventory1798077000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE ticket_inventory (
        ticket_type_id uuid PRIMARY KEY,
        event_id uuid NOT NULL,
        organizer_id uuid NOT NULL,
        event_title varchar(200) NOT NULL,
        name varchar(100) NOT NULL,
        price numeric(10,2) NOT NULL,
        total integer NOT NULL,
        available integer NOT NULL,
        starts_at timestamptz NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'OPEN',
        event_version integer NOT NULL,
        CONSTRAINT ticket_inventory_price_check CHECK (price >= 0),
        CONSTRAINT ticket_inventory_total_check CHECK (total > 0),
        CONSTRAINT ticket_inventory_available_check CHECK (available >= 0 AND available <= total),
        CONSTRAINT ticket_inventory_status_check CHECK (status IN ('OPEN', 'CLOSED'))
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_ticket_inventory_event_id ON ticket_inventory (event_id)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE ticket_inventory');
  }
}
