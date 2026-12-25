export const TEST_DATABASE = 'notification_test_db';

export function testDatabaseUrl() {
  process.loadEnvFile('.env');
  const url = new URL(process.env.NOTIFICATION_DB_URL!);
  url.pathname = `/${TEST_DATABASE}`;
  return url;
}
