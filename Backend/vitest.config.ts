import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 30000,
    fileParallelism: false,
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/integration.test.ts', 'tests/gap-closure.test.ts'],
  },
});
