/**
 * Mock `virtual:eldra/messages` for vitest (aliased in `vitest.config.ts`). The theme's own
 * strings come through Nuxt i18n in these tests, so the module is the shape
 * `@eldrajs/vite-plugin-theme` serves for a theme with no `i18n/` directory.
 */
export default { defaultLocale: 'en-US', locales: {} as Record<string, Record<string, string>> };
