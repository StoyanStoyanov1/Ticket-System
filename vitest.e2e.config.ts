import { defineConfig } from 'vitest/config';
import baseConfig from './vitest.config.js';

export default defineConfig({
  ...baseConfig,
  test: {
    include: ['apps/**/test/**/*.e2e-spec.ts'],
    globalSetup: ['./apps/user-service/test/create-test-database.ts'],
    setupFiles: ['./apps/user-service/test/test-env.ts'],
    fileParallelism: false,
    hookTimeout: 30000,
  },
});
