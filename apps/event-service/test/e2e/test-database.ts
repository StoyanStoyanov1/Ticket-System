export const TEST_DATABASE = 'event_test_db';

export function testDatabaseUrl() {
  process.loadEnvFile('.env');
  const url = new URL(process.env.EVENT_DB_URL!);
  url.pathname = `/${TEST_DATABASE}`;
  return url;
}
