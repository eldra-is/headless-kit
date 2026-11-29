/**
 * The kit's packages ship `virtual:eldra/*` imports that only this module's Vite plugin resolves.
 * Nitro's prerender bundles node_modules on its own and does not run that plugin over code it
 * treats as external, so a theme on the published packages fails `nuxt generate` unless Nuxt
 * transpiles them. Added here so a merchant's theme does not need its own `build.transpile` entry.
 */
export const KIT_TRANSPILE_PATTERN = /@eldrajs\//;

type TranspileEntry =
  | string
  | RegExp
  | ((ctx: { isClient?: boolean; isServer?: boolean; isDev: boolean }) => string | RegExp | false);

/** Adds the kit pattern to Nuxt's `build.transpile` unless an entry for the kit is already there. */
export function addKitTranspile(transpile: TranspileEntry[]): void {
  const present = transpile.some(
    (entry) =>
      (entry instanceof RegExp && entry.source === KIT_TRANSPILE_PATTERN.source) ||
      (typeof entry === 'string' && entry === '@eldrajs')
  );
  if (!present) transpile.push(KIT_TRANSPILE_PATTERN);
}
