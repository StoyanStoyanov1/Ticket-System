import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  oxc: {
    decorator: { legacy: true, emitDecoratorMetadata: true },
  },
  resolve: {
    alias: {
      '@app/auth': fromRoot('./libs/auth/src/index.ts'),
      '@app/contracts': fromRoot('./libs/contracts/src/index.ts'),
      '@app/messaging': fromRoot('./libs/messaging/src/index.ts'),
      '@app/observability': fromRoot('./libs/observability/src/index.ts'),
      '@app/database': fromRoot('./libs/database/src/index.ts'),
    },
  },
  test: {
    include: ['apps/**/*.spec.ts', 'libs/**/*.spec.ts'],
  },
});
