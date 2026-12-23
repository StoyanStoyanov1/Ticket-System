export const TEST_DATABASE = 'user_test_db';

export function testDatabaseUrl() {
  process.loadEnvFile('.env');
  const url = new URL(process.env.USER_DB_URL!);
  url.pathname = `/${TEST_DATABASE}`;
  return url;
}
