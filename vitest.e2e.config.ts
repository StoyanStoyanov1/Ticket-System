import { defineConfig } from 'vitest/config';
import baseConfig from './vitest.config.js';

export default defineConfig({
  ...baseConfig,
  test: {
    include: ['apps/**/test/**/*.e2e-spec.ts'],
    globalSetup: [
      './apps/user-service/test/e2e/create-test-database.ts',
      './apps/event-service/test/e2e/create-test-database.ts',
      './apps/booking-service/test/e2e/create-test-database.ts',
      './apps/notification-service/test/e2e/create-test-database.ts',
    ],
    setupFiles: [
      './apps/user-service/test/e2e/test-env.ts',
      './apps/event-service/test/e2e/test-env.ts',
      './apps/booking-service/test/e2e/test-env.ts',
      './apps/notification-service/test/e2e/test-env.ts',
    ],
    fileParallelism: false,
    hookTimeout: 30000,
  },
});
