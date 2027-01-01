import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

/** Every theme project: the starter and each site template's own. */
const themes = readdirSync('examples')
  .map((name) => `examples/${name}`)
  .filter((dir) => existsSync(`${dir}/blocks`));

export default defineConfig({
  test: {
    projects: [
      'packages/*',
      ...themes,
      { test: { name: 'scripts', environment: 'node', include: ['scripts/**/*.spec.mjs'] } },
    ],
    reporters: process.env.CI ? ['github-actions', 'verbose'] : ['default'],
  },
});
