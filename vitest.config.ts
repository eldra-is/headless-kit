import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/*',
      'examples/starter-nuxt',
      { test: { name: 'scripts', environment: 'node', include: ['scripts/**/*.spec.mjs'] } },
    ],
    reporters: process.env.CI ? ['github-actions', 'verbose'] : ['default'],
  },
});
