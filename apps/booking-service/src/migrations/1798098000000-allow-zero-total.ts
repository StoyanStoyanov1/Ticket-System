import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowZeroTotal1798098000000 implements MigrationInterface {
  name = 'AllowZeroTotal1798098000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE ticket_inventory
        DROP CONSTRAINT ticket_inventory_total_check,
        ADD CONSTRAINT ticket_inventory_total_check CHECK (total >= 0)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE ticket_inventory
        DROP CONSTRAINT ticket_inventory_total_check,
        ADD CONSTRAINT ticket_inventory_total_check CHECK (total > 0)
    `);
  }
}
