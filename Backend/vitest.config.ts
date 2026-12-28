import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 30000,
    fileParallelism: false,
    include: ['tests/**/*.test.ts'],
    // Legacy end-to-end suites were fully commented out in 6032bd0 and excluded
    // in 2957496; checkout-regression.test.ts provides active DB-backed coverage.
    exclude: ['tests/integration.test.ts', 'tests/gap-closure.test.ts'],
    // Never allow unit/integration suites to inherit a production DB URI from .env.
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/zevrano_test',
      MONGODB_URI_TEST: 'mongodb://127.0.0.1:27017/zevrano_test',
      JWT_ACCESS_SECRET: 'test-only-access-secret-at-least-32-chars',
      JWT_REFRESH_SECRET: 'test-only-refresh-secret-at-least-32-chars',
      COOKIE_SECRET: 'test-only-cookie-secret',
      OTP_HASH_SECRET: 'test-only-otp-pepper-at-least-32-chars',
      EMAIL_FROM_ADDRESS: 'orders@example.test',
      APP_BASE_URL: 'https://www.zavrenowears.com',
    },
  },
});
