import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Property tests can be scaled up with PROPERTY_RUNS; give them room.
    testTimeout: 300_000,
  },
});
