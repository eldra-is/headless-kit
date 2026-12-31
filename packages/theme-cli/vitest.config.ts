import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'theme-cli',
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    // Most specs start the built CLI, several more than once.
    testTimeout: 30_000,
  },
});
