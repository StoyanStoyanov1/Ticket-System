import { testDatabaseUrl } from './test-database.js';

process.env.BOOKING_DB_URL = testDatabaseUrl().toString();
process.env.KAFKA_CONSUMER_ENABLED = 'false';
