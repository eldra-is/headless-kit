import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createViteServer } from 'vitest/node';
import { run } from './localPackages.mjs';

/** The starter's mock gateway (`test/support/mockGateway.ts`), for a script that Node runs itself. */
export async function startStarterGateway(themeDir) {
  // The starter's tsconfig extends the one Nuxt writes, and Vite reads it for every file.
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
  const support = await loader.ssrLoadModule(join(themeDir, 'test', 'support', 'mockGateway.ts'));
  const gateway = await support.startMockGateway();
  return {
    url: gateway.url,
    orgId: support.ORG_ID,
    productPath: `/products/${support.PRODUCT_HANDLE}`,
    async close() {
      await gateway.close();
      await loader.close();
    },
  };
}
