import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCategoriesAndLocations1798035000000 implements MigrationInterface {
  name = 'CreateCategoriesAndLocations1798035000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE categories (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        parent_id uuid REFERENCES categories (id),
        slug varchar(120) NOT NULL UNIQUE,
        name varchar(100) NOT NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_categories_parent_id ON categories (parent_id)',
    );
    await queryRunner.query(`
      CREATE TABLE countries (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        name varchar(100) NOT NULL
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX uq_countries_name ON countries (lower(name))',
    );
    await queryRunner.query(`
      CREATE TABLE cities (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        country_id uuid NOT NULL REFERENCES countries (id),
        name varchar(100) NOT NULL,
        status varchar(20) NOT NULL CHECK (status IN ('PENDING', 'APPROVED')),
        created_by uuid NOT NULL
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX uq_cities_country_name ON cities (country_id, lower(name))',
    );
    await queryRunner.query(`
      CREATE TABLE addresses (
        id uuid PRIMARY KEY DEFAULT uuidv7(),
        city_id uuid NOT NULL REFERENCES cities (id),
        street varchar(200) NOT NULL,
        venue_name varchar(200) NOT NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_addresses_city_id ON addresses (city_id)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE addresses');
    await queryRunner.query('DROP TABLE cities');
    await queryRunner.query('DROP TABLE countries');
    await queryRunner.query('DROP TABLE categories');
  }
}
