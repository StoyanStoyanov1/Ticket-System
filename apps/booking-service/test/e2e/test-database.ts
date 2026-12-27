export const TEST_DATABASE = 'booking_test_db';

export function testDatabaseUrl() {
  process.loadEnvFile('.env');
  const url = new URL(process.env.BOOKING_DB_URL!);
  url.pathname = `/${TEST_DATABASE}`;
  return url;
}
