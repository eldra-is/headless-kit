import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createViteServer } from 'vitest/node';
import { run } from './localPackages.mjs';

/** Loads modules of a theme's `test/support`, for a script that Node runs itself. */
export async function themeSupport(themeDir) {
  // The theme's tsconfig extends the one Nuxt writes, and Vite reads it for every file.
  if (!existsSync(join(themeDir, '.nuxt', 'tsconfig.json'))) {
    run('pnpm', ['exec', 'nuxi', 'prepare'], themeDir);
  }
  const loader = await createViteServer({
    root: themeDir,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  return {
    load: (name) => loader.ssrLoadModule(join(themeDir, 'test', 'support', name)),
    close: () => loader.close(),
  };
}

/** A theme's mock gateway (`test/support/mockGateway.ts`), with no product when the theme has no shop. */
export async function startThemeGateway(themeDir) {
  const support = await themeSupport(themeDir);
  const mock = await support.load('mockGateway.ts');
  const { mockSite } = await support.load('mockSite.ts');
  const gateway = await mock.startMockGateway();
  return {
    url: gateway.url,
    orgId: mock.ORG_ID,
    productPath: mockSite.shop ? `/products/${mock.PRODUCT_HANDLE}` : null,
    requests: gateway.requests,
    async close() {
      await gateway.close();
      await support.close();
    },
  };
}
