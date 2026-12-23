import { DataSource } from 'typeorm';
import { TEST_DATABASE, testDatabaseUrl } from './test-database.js';

export default async function createTestDatabase() {
  const url = testDatabaseUrl();
  const server = new DataSource({
    type: 'postgres',
    host: url.hostname,
    port: Number(url.port),
    username: 'postgres',
    password: process.env.POSTGRES_PASSWORD,
    database: 'postgres',
  });
  await server.initialize();
  await server.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
  await server.query(`CREATE DATABASE ${TEST_DATABASE} OWNER ${url.username}`);
  await server.destroy();
}
